import { config } from "./config.ts";
import { llmEnabled, publicLlmSettings, updateLlmSettings } from "./llm/settings.ts";
import {
  memoryBackendMode,
  publicPineconeSettings,
  updatePineconeSettings,
} from "./memory/settings.ts";
import { publicSpriteSettings, updateSpriteSettings } from "./execution/settings.ts";
import { runSpriteRemote } from "./execution/sprite.ts";
import { spriteRemoteEnabled } from "./execution/config.ts";
import { testLlmConnection } from "./grok/client.ts";
import { executionMode } from "./execution/index.ts";
import { clearSessionCookie, parseCookies, setSessionCookie } from "./cookies.ts";
import { Domain } from "./domain.ts";
import { badRequest, HttpError, tooMany, unauthorized } from "./errors.ts";
import type { Ctx, Router } from "./http.ts";
import { rateLimit } from "./rateLimit.ts";
import { asObject, DECISIONS, email, LANGUAGES, oneOf, optionalStr, str } from "./validate.ts";
import type { Decision, Shipment, ValidationReport } from "../../src/lib/types.ts";
import {
  getIssue,
  identifyAccount,
  isRepoProvider,
  listIssues,
  listRepos,
  lookupRepo,
  pushFile,
  type RepoProvider,
} from "./repos/provider.ts";
import {
  deleteConnection,
  getConnection,
  listConnections,
  publicConnection,
  saveConnection,
  saveProviderToken,
} from "./repos/store.ts";

function ip(ctx: Ctx) {
  const forwarded = String(ctx.req.headers["x-forwarded-for"] || "")
    .split(",")[0]
    .trim();
  return forwarded || String(ctx.req.socket.remoteAddress || "unknown");
}

function tokenOf(ctx: Ctx) {
  return parseCookies(ctx.req)[config.cookieName];
}

function requireRepoProvider(value: string): RepoProvider {
  if (!isRepoProvider(value)) throw badRequest("provider is invalid");
  return value;
}

export function registerRoutes(router: Router, domain: Domain) {
  router.get(
    "/api/health",
    () => {
      let db: "ok" | "error" = "ok";
      try {
        domain.db.prepare("SELECT 1 AS ok").get();
      } catch {
        db = "error";
      }
      const llm = publicLlmSettings();
      const generation = llmEnabled() ? "grok" : "unconfigured";
      return {
        ok: db === "ok",
        status: db === "ok" ? "ready" : "degraded",
        db,
        phase: 6,
        generation,
        provider: llmEnabled() ? llm.provider : null,
        model: llmEnabled() ? llm.model : null,
        llm: {
          mode: generation,
          provider: llmEnabled() ? llm.provider : null,
          model: llmEnabled() ? llm.model : null,
        },
        execution: executionMode(),
        memory: memoryBackendMode(),
      };
    },
    false,
  );

  router.get("/api/settings/llm", () => publicLlmSettings());

  router.put("/api/settings/llm", (ctx) => {
    if (!rateLimit(`llm-settings:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    return updateLlmSettings(asObject(ctx.body ?? {}));
  });

  router.post("/api/settings/llm/test", async (ctx) => {
    if (!rateLimit(`llm-test:${ctx.userId}`, 20, 15 * 60_000)) throw tooMany();
    return testLlmConnection();
  });

  router.get("/api/settings/pinecone", () => publicPineconeSettings());

  router.put("/api/settings/pinecone", (ctx) => {
    if (!rateLimit(`pinecone-settings:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    return updatePineconeSettings(asObject(ctx.body ?? {}));
  });
  router.get("/api/settings/sprite", () => publicSpriteSettings());
  router.put("/api/settings/sprite", (ctx) => {
    if (!rateLimit(`sprite-settings:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    return updateSpriteSettings(asObject(ctx.body ?? {}));
  });
  router.post("/api/settings/sprite/test", async (ctx) => {
    if (!rateLimit(`sprite-test:${ctx.userId}`, 20, 15 * 60_000)) throw tooMany();
    if (!spriteRemoteEnabled()) throw badRequest("Save a Sprite URL before testing the connection");
    try {
      const result = await runSpriteRemote({
        code: 'console.log("sprite-ok")',
        filename: "sprite-check.js",
        language: "javascript",
      });
      return {
        ok: result.verdict === "SURVIVED",
        mode: result.mode,
        verdict: result.verdict,
        summary: result.summary,
      };
    } catch (err) {
      throw new HttpError(
        502,
        "SPRITE_ERROR",
        err instanceof Error ? err.message : "Sprite connection failed",
      );
    }
  });

  router.post(
    "/api/auth/register",
    async (ctx) => {
      if (!rateLimit(`reg:${ip(ctx)}`, 10, 15 * 60_000)) throw tooMany();
      const body = asObject(ctx.body);
      const result = await domain.register(
        email(body.email),
        str(body.password, "password", { min: config.passwordMin, max: config.passwordMax }),
        str(body.name, "name", { min: 1, max: 80 }),
      );
      setSessionCookie(ctx.res, result.token, Math.floor(config.sessionTtlMs / 1000));
      return { user: result.user };
    },
    false,
  );

  router.post(
    "/api/auth/login",
    async (ctx) => {
      if (!rateLimit(`login:${ip(ctx)}`, 12, 15 * 60_000)) throw tooMany();
      const body = asObject(ctx.body);
      const result = await domain.login(
        email(body.email),
        str(body.password, "password", { min: 1, max: config.passwordMax }),
      );
      setSessionCookie(ctx.res, result.token, Math.floor(config.sessionTtlMs / 1000));
      return { user: result.user };
    },
    false,
  );

  router.post(
    "/api/auth/logout",
    (ctx) => {
      domain.logout(tokenOf(ctx));
      clearSessionCookie(ctx.res);
      return { ok: true };
    },
    false,
  );

  router.get(
    "/api/auth/me",
    (ctx) => {
      if (!ctx.userId) throw unauthorized();
      return { user: domain.getUser(ctx.userId), preferences: domain.getPreferences(ctx.userId) };
    },
    false,
  );

  router.get("/api/bootstrap", (ctx) => domain.bootstrap(ctx.userId!));

  router.patch("/api/me", (ctx) => {
    const body = asObject(ctx.body ?? {});
    return domain.updateProfile(ctx.userId!, {
      name: body.name != null ? str(body.name, "name", { min: 1, max: 80 }) : undefined,
      mascot: typeof body.mascot === "boolean" ? body.mascot : undefined,
      pokes: typeof body.pokes === "number" ? body.pokes : undefined,
      connected:
        body.connected && typeof body.connected === "object"
          ? (body.connected as Record<string, string>)
          : undefined,
      defaultLanguage:
        body.defaultLanguage === undefined
          ? undefined
          : (optionalStr(body.defaultLanguage, "defaultLanguage", 40) as string | null),
      defaultStack:
        body.defaultStack === undefined
          ? undefined
          : (optionalStr(body.defaultStack, "defaultStack", 40) as string | null),
    });
  });

  router.post("/api/me/reset", (ctx) => domain.resetUserData(ctx.userId!));

  router.get("/api/challenges", (ctx) => ({ challenges: domain.listChallenges(ctx.userId!) }));
  router.post("/api/challenges", (ctx) => domain.createChallenge(ctx.userId!, asObject(ctx.body)));
  router.get("/api/challenges/:id", (ctx) => domain.getChallenge(ctx.userId!, ctx.params.id));
  router.patch("/api/challenges/:id", (ctx) =>
    domain.updateChallenge(ctx.userId!, ctx.params.id, asObject(ctx.body ?? {})),
  );

  router.get("/api/sessions", (ctx) => ({ sessions: domain.listSessions(ctx.userId!) }));
  router.post("/api/sessions", (ctx) => {
    const body = asObject(ctx.body);
    return domain.createSession(
      ctx.userId!,
      str(body.challengeId, "challengeId", { min: 3, max: 80 }),
    );
  });
  router.get("/api/sessions/:id", (ctx) => domain.getSession(ctx.userId!, ctx.params.id));
  router.patch("/api/sessions/:id", (ctx) => {
    const body = asObject(ctx.body ?? {});
    return domain.updateSession(ctx.userId!, ctx.params.id, {
      status: body.status as "active" | "paused" | "completed" | undefined,
      stage: body.stage === undefined ? undefined : (body.stage as string | null),
      finalCandidateId: body.finalCandidateId as string | null | undefined,
    });
  });
  router.post("/api/sessions/:id/improve", (ctx) => {
    const body = asObject(ctx.body);
    return domain.startImprovement(
      ctx.userId!,
      ctx.params.id,
      str(body.prompt, "prompt", { min: 6, max: 2000 }),
    );
  });
  router.post("/api/sessions/:id/generate", async (ctx) => {
    if (!rateLimit(`gen:${ctx.userId}`, 30, 15 * 60_000)) throw tooMany();
    const body = asObject(ctx.body ?? {});
    const roundIndex = Number(body.roundIndex ?? 0);
    if (!Number.isInteger(roundIndex) || roundIndex < 0) throw badRequest("roundIndex is invalid");
    return domain.generate(ctx.userId!, ctx.params.id, roundIndex);
  });
  router.get("/api/sessions/:id/implementations", (ctx) => ({
    implementations: domain.listImplementations(ctx.userId!, ctx.params.id),
  }));
  router.get("/api/sessions/:id/decisions", (ctx) => ({
    decisions: domain.listDecisions(ctx.userId!, ctx.params.id),
  }));
  router.put("/api/sessions/:id/rounds/:round/decisions/:implementationId", (ctx) => {
    const body = asObject(ctx.body);
    const decision = oneOf(body.decision, "decision", DECISIONS) as Decision;
    return domain.decide(
      ctx.userId!,
      ctx.params.id,
      Number(ctx.params.round),
      ctx.params.implementationId,
      decision,
    );
  });
  router.post("/api/sessions/:id/rounds/:round/validate", (ctx) => {
    const body = asObject(ctx.body);
    const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
    return domain.startValidation(ctx.userId!, ctx.params.id, Number(ctx.params.round), ids);
  });
  router.post("/api/sessions/:id/ship", async (ctx) => {
    if (!rateLimit(`ship:${ctx.userId}`, 30, 15 * 60_000)) throw tooMany();
    const body = asObject(ctx.body);
    const candidateId = str(body.candidateId, "candidateId");
    const shipment = body.shipment as Shipment | undefined;
    const kind = shipment?.kind;
    if (kind === "zip") {
      const label = shipment?.label
        ? str(shipment.label, "label", { min: 1, max: 200 })
        : "implementation.txt";
      return domain.ship(ctx.userId!, ctx.params.id, candidateId, {
        kind: "zip",
        label,
        url: "",
        at: new Date().toISOString(),
      });
    }
    if (kind === "repo" || kind === "pr" || kind === "mr" || body.provider != null) {
      const session = domain.getSession(ctx.userId!, ctx.params.id);
      const provider = body.provider ?? session.challenge.repo?.provider;
      return domain.shipToProvider(
        ctx.userId!,
        ctx.params.id,
        candidateId,
        requireRepoProvider(String(provider ?? "")),
        kind === "pr" || kind === "mr" ? kind : "repo",
      );
    }
    throw badRequest("shipment is required");
  });

  router.get("/api/repos", (ctx) => ({ connections: listConnections(ctx.userId!) }));

  router.get("/api/repos/:provider", (ctx) => {
    const provider = requireRepoProvider(ctx.params.provider);
    return { connection: publicConnection(getConnection(ctx.userId!, provider)) };
  });

  router.put("/api/repos/:provider", async (ctx) => {
    if (!rateLimit(`repos:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const body = asObject(ctx.body ?? {});
    const repo = optionalStr(body.repo, "repo", 300);
    const token = body.clearToken === true ? null : optionalStr(body.token, "token", 500);
    if (repo) {
      const current = getConnection(ctx.userId!, provider);
      const nextToken = token || (body.clearToken === true ? null : current?.token || null);
      const looked = await lookupRepo(provider, repo, nextToken);
      if (looked.private && !nextToken)
        throw unauthorized("Save a provider token before connecting a private repository");
      return {
        connection: saveConnection(ctx.userId!, {
          provider,
          account: looked.account,
          fullName: looked.fullName,
          defaultBranch: looked.defaultBranch,
          language: looked.language,
          url: looked.url,
          token: nextToken,
          keepToken: nextToken == null,
        }),
      };
    }
    if (body.clearToken === true || token)
      return { connection: saveProviderToken(ctx.userId!, provider, token) };
    throw badRequest("token or repository is required");
  });

  router.delete("/api/repos/:provider", (ctx) =>
    deleteConnection(ctx.userId!, requireRepoProvider(ctx.params.provider)),
  );

  router.post("/api/repos/:provider/connect", async (ctx) => {
    if (!rateLimit(`repos-connect:${ctx.userId}`, 30, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const body = asObject(ctx.body ?? {});
    const repo = str(body.repo, "repo", { min: 3, max: 240 });
    const incoming = optionalStr(body.token, "token", 500);
    const token = incoming || getConnection(ctx.userId!, provider)?.token || null;
    const connected = await lookupRepo(provider, repo, token);
    if (connected.private && !token)
      throw unauthorized("Save a provider token before connecting a private repository");
    const connection = saveConnection(ctx.userId!, {
      provider,
      account: connected.account,
      fullName: connected.fullName,
      defaultBranch: connected.defaultBranch,
      language: connected.language,
      url: connected.url,
      token: incoming,
      keepToken: incoming == null,
    });
    return { connection, repo: connected };
  });

  router.post("/api/repos/:provider/lookup", async (ctx) => {
    if (!rateLimit(`repos-lookup:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const body = asObject(ctx.body ?? {});
    const repo = str(body.repo, "repo", { min: 3, max: 240 });
    const token = getConnection(ctx.userId!, provider)?.token || null;
    const connected = await lookupRepo(provider, repo, token);
    if (connected.private && !token)
      throw unauthorized("Save a provider token before reading a private repository");
    return { repo: connected };
  });

  router.post("/api/repos/:provider/account", async (ctx) => {
    if (!rateLimit(`repos-account:${ctx.userId}`, 30, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const body = asObject(ctx.body ?? {});
    const current = getConnection(ctx.userId!, provider);
    if (body.clearToken === true) {
      if (current?.fullName) return { connection: saveProviderToken(ctx.userId!, provider, null), account: current.account };
      deleteConnection(ctx.userId!, provider);
      return { connection: null, account: "" };
    }
    const incoming = optionalStr(body.token, "token", 500);
    const token = incoming || current?.token || null;
    if (!token) throw badRequest("token is required");
    const account = await identifyAccount(provider, token);
    const connection = saveConnection(ctx.userId!, {
      provider,
      account,
      fullName: current?.fullName || "",
      defaultBranch: current?.defaultBranch || "main",
      language: current?.language || "Unknown",
      url: current?.url || "",
      token,
      keepToken: false,
    });
    return { connection, account };
  });

  router.get("/api/repos/:provider/list", async (ctx) => {
    if (!rateLimit(`repos-list:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const token = getConnection(ctx.userId!, provider)?.token || null;
    const label = provider === "github" ? "GitHub" : provider === "gitlab" ? "GitLab" : "Bitbucket";
    if (!token)
      throw badRequest(`Save a ${label} access token in Settings before listing repositories`);
    return { repos: await listRepos(provider, token) };
  });

  router.get("/api/repos/:provider/issues", async (ctx) => {
    if (!rateLimit(`repos-issues:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const repo =
      ctx.url.searchParams.get("repo") || getConnection(ctx.userId!, provider)?.fullName || "";
    if (!repo) throw badRequest("repo is required");
    const token = getConnection(ctx.userId!, provider)?.token || null;
    const connected = await lookupRepo(provider, repo, token);
    if (connected.private && !token)
      throw unauthorized("Save a provider token before reading a private repository");
    return {
      repo: connected,
      connection: publicConnection(getConnection(ctx.userId!, provider)),
      issues: await listIssues(provider, connected.fullName, token),
    };
  });

  router.get("/api/repos/:provider/issue", async (ctx) => {
    if (!rateLimit(`repos-issue:${ctx.userId}`, 60, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const repo =
      ctx.url.searchParams.get("repo") || getConnection(ctx.userId!, provider)?.fullName || "";
    if (!repo) throw badRequest("repo is required");
    const number = Number(ctx.url.searchParams.get("number") || "");
    if (!Number.isInteger(number) || number < 1) throw badRequest("issue number is required");
    const token = getConnection(ctx.userId!, provider)?.token || null;
    const connected = await lookupRepo(provider, repo, token);
    if (connected.private && !token)
      throw unauthorized("Save a provider token before reading a private repository");
    return {
      repo: connected,
      connection: publicConnection(getConnection(ctx.userId!, provider)),
      issue: await getIssue(provider, connected.fullName, number, token),
    };
  });

  router.put("/api/repos/:provider/token", (ctx) => {
    if (!rateLimit(`repos-token:${ctx.userId}`, 30, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const body = asObject(ctx.body ?? {});
    const token = body.clear === true ? null : optionalStr(body.token, "token", 500);
    if (body.clear !== true && !token) throw badRequest("token is required");
    return { connection: saveProviderToken(ctx.userId!, provider, token) };
  });

  router.post("/api/repos/:provider/push", async (ctx) => {
    if (!rateLimit(`repos-push:${ctx.userId}`, 20, 15 * 60_000)) throw tooMany();
    const provider = requireRepoProvider(ctx.params.provider);
    const current = getConnection(ctx.userId!, provider);
    if (!current?.fullName) throw badRequest(`Connect a ${provider} repository first`);
    if (!current.token)
      throw badRequest(`Save a ${provider} access token before writing to the repository`);
    const body = asObject(ctx.body ?? {});
    const path = str(body.path, "path", { min: 1, max: 240 });
    const content = str(body.content, "content", { min: 1, max: 200_000 });
    const message = str(body.message, "message", { min: 3, max: 200 });
    const branch = optionalStr(body.branch, "branch", 120) || current.defaultBranch;
    return {
      push: await pushFile({
        provider,
        fullName: current.fullName,
        token: current.token,
        branch,
        path,
        content,
        message,
        startBranch: current.defaultBranch,
      }),
    };
  });

  router.get("/api/implementations/:id", (ctx) =>
    domain.getImplementation(ctx.userId!, ctx.params.id),
  );
  router.patch("/api/implementations/:id", (ctx) => {
    const body = asObject(ctx.body);
    return domain.updateImplementationCode(
      ctx.userId!,
      ctx.params.id,
      str(body.code, "code", { min: 1, max: 200_000 }),
      optionalStr(body.note, "note", 200) ?? undefined,
    );
  });
  router.get("/api/implementations/:id/versions", (ctx) => ({
    versions: domain.listVersions(ctx.userId!, ctx.params.id),
  }));
  router.post("/api/implementations/:id/restore", (ctx) => {
    const body = asObject(ctx.body);
    const version = Number(body.version);
    if (!Number.isInteger(version) || version < 1) throw badRequest("version is invalid");
    return domain.restoreVersion(ctx.userId!, ctx.params.id, version);
  });
  router.post("/api/implementations/:id/validate", () => domain.validateFixture());
  router.post("/api/implementations/:id/validations", async (ctx) => {
    if (!rateLimit(`exec:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    return domain.validateExecution(ctx.userId!, ctx.params.id);
  });
  router.get("/api/implementations/:id/validations", (ctx) => ({
    validations: domain.listValidations(ctx.userId!, ctx.params.id),
  }));
  router.post("/api/implementations/:id/reports", (ctx) => {
    const impl = domain.getImplementation(ctx.userId!, ctx.params.id);
    const report = asObject(ctx.body) as unknown as ValidationReport;
    if (!report.outcome || !Array.isArray(report.tests)) throw badRequest("report is invalid");
    return domain.recordReport(ctx.userId!, impl.sessionId, impl.roundIndex, {
      ...report,
      candidateId: impl.id,
      simulated: report.simulated === true,
    });
  });

  router.get("/api/saved", (ctx) => ({ saved: domain.listSaved(ctx.userId!) }));
  router.post("/api/saved", (ctx) => {
    const body = asObject(ctx.body);
    return {
      saved: domain.save(
        ctx.userId!,
        str(body.implementationId, "implementationId"),
        body.via === "details" ? "details" : "swipe",
      ),
    };
  });
  router.delete("/api/saved/:id", (ctx) => ({ saved: domain.unsave(ctx.userId!, ctx.params.id) }));

  router.post("/api/memory/ingest-pr", async (ctx) => {
    if (!rateLimit(`memory:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany();
    const body = asObject(ctx.body ?? {});
    const language =
      body.language == null || body.language === ""
        ? null
        : oneOf(body.language, "language", LANGUAGES);
    const memory = await domain.memory.ingestPastPr({
      userId: ctx.userId!,
      title: str(body.title, "title", { min: 3, max: 160 }),
      description: optionalStr(body.description, "description", 8000) ?? undefined,
      diff: optionalStr(body.diff, "diff", 100_000) ?? undefined,
      code: optionalStr(body.code, "code", 100_000) ?? undefined,
      language,
      tags: Array.isArray(body.tags) ? body.tags.map(String).slice(0, 8) : undefined,
    });
    return {
      entry: domain.memory.publicEntry(memory),
      profile: domain.memory.profile(ctx.userId!),
    };
  });
  router.get("/api/memory/profile", (ctx) => domain.memory.profile(ctx.userId!));
  router.get("/api/memory/entries", (ctx) => ({
    entries: domain.memory.listEntries(ctx.userId!),
    profile: domain.memory.profile(ctx.userId!),
  }));
  router.delete("/api/memory/entries/:id", async (ctx) =>
    domain.memory.deleteEntry(ctx.userId!, ctx.params.id),
  );
  router.delete("/api/memory/reset", async (ctx) => domain.memory.reset(ctx.userId!));

  router.get("/api/activity", (ctx) => ({ events: domain.listActivity(ctx.userId!) }));
  router.put("/api/achievements", (ctx) => {
    const body = asObject(ctx.body);
    const achievements =
      body.achievements && typeof body.achievements === "object"
        ? (body.achievements as Record<string, string>)
        : {};
    return { achievements: domain.setAchievements(ctx.userId!, achievements) };
  });
}
