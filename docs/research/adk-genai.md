# Research: ADK for TypeScript, Google Gen AI SDK, Gemini model IDs, Firebase App Hosting

Researched 2026-12-10 against primary sources only: the npm registry, the published package tarballs, the official GitHub repos, the official docs, and Firebase docs. Where the official docs and the shipped code disagree or leave something out, this file says so.

---

## 1. Agent Development Kit (ADK) for TypeScript

### Package and version

| Item | Value | Source |
|---|---|---|
| npm package | `@google/adk` | https://registry.npmjs.org/@google/adk/latest |
| Latest version | **2.5.0** (published 2026-11-12, dist-tag `latest`) | https://registry.npmjs.org/@google/adk |
| Repo | https://github.com/google/adk-js | `repository` field in the registry metadata |
| Dev tools (CLI / dev UI, optional) | `@google/adk-devtools` (dev dependency) | https://github.com/google/adk-js/blob/main/README.md ("Installation") |
| Node.js | "ADK for TypeScript requires Node.js 20.19 or newer." | adk-js README, "Installation" |
| Its own `@google/genai` dependency | `^2.29.1` (so it does **not** use the 3.x line that `@google/genai@latest` is on; expect two copies in `node_modules` if the app also installs `@google/genai@3`) | `dependencies` in https://registry.npmjs.org/@google/adk/latest |
| Its own `zod` dependency | `^4.6.7`; also depends on `zod-to-json-schema ^3.25.1` | same |
| Optional peers | `express`, `@mikro-orm/*`, `@google-cloud/storage`, `@google-cloud/secret-manager`, `@google-cloud/aiplatform`, `@modelcontextprotocol/sdk` (all `optional: true`) | `peerDependenciesMeta` in the registry metadata |

Install (from the official getting-started page, https://adk.dev/get-started/typescript/):

```bash
npm install @google/adk
npm install -D @google/adk-devtools
```

The getting-started sample imports `zod` but its install steps don't include it, so add `zod` yourself (`npm install zod`).

### API key environment variables

The ADK Gemini model class reads `GOOGLE_GENAI_API_KEY`, then `GOOGLE_API_KEY`, then `GEMINI_API_KEY`. If none is set it throws: "API key must be provided via constructor or the GOOGLE_GENAI_API_KEY, GOOGLE_API_KEY or GEMINI_API_KEY environment variable." Source: `dist/esm/models/google_llm.js` lines 57 and 333 in the `@google/adk@2.5.0` tarball (`npm pack @google/adk@2.5.0`). So the planned `GEMINI_API_KEY` secret works without code changes. You can also pass an explicit `Gemini` model instance, exported from the package (`export { Gemini, geminiInitParams }` in `dist/types/common.d.ts`), whose constructor takes `{ model, apiKey, ... }` (`dist/types/models/google_llm.d.ts`).

### Defining an `LlmAgent` with typed, read-only function tools

Official sample, verbatim (https://adk.dev/get-started/typescript/, `agent.ts`):

```typescript
import {FunctionTool, LlmAgent} from '@google/adk';
import {z} from 'zod';

/* Mock tool implementation */
const getCurrentTime = new FunctionTool({
  name: 'get_current_time',
  description: 'Returns the current time in a specified city.',
  parameters: z.object({
    city: z.string().describe("The name of the city for which to retrieve the current time."),
  }),
  execute: ({city}) => {
    return {status: 'success', report: `The current time in ${city} is 10:30 AM`};
  },
});

export const rootAgent = new LlmAgent({
  name: 'hello_time_agent',
  model: 'gemini-flash-latest',
  description: 'Tells the current time in a specified city.',
  instruction: `You are a helpful assistant that tells the current time in a city.
                Use the 'get_current_time' tool for this purpose.`,
  tools: [getCurrentTime],
});
```

What the shipped type definitions say about `FunctionTool` (`dist/types/tools/function_tool.d.ts` in `@google/adk@2.5.0`):

- `parameters` accepts `z3.ZodObject | z4.ZodObject | Schema | undefined`, where `Schema` is the `@google/genai` OpenAPI-style schema type. Zod v3 and v4 both work, and `execute`'s argument type is inferred from the Zod object.
- "Those arguments are checked only when `parameters` is a Zod object schema: it is applied with `parse()`, so a call that does not match is rejected and `execute` receives the parsed value." **So use Zod, not a raw JSON/genai `Schema`, if you want ADK to validate tool arguments at runtime.**
- `description` is required: "TypeScript types and JSDoc are erased at runtime ... so `description` is required and per-argument descriptions have to live in the schema — typically as Zod `.describe()` calls."
- Optional `response?: SchemaLike` describes the return value. `requireConfirmation` adds a human-in-the-loop gate (not needed for read-only tools).
- A tool with no inputs (e.g. `getTotals`) can leave out `parameters` or pass `z.object({})`.
- `LlmAgent` options include `model?: string | BaseLlm`, `instruction?: string | InstructionProvider`, `tools?: ToolUnion[]`, `outputSchema?` (`dist/types/agents/llm_agent.d.ts` lines 128–190). `Agent` is exported as an alias of `LlmAgent` (`dist/types/common.d.ts` line 19).

### Running it programmatically (Runner / InMemoryRunner)

The adk.dev getting-started and "runtime" pages document only the CLI (`npx adk run`) and dev UI (`npx adk web`). Programmatic use is documented in the repo's runner guide: https://github.com/google/adk-js/blob/main/docs/guides/runners/index.md. Its "Get started" example, verbatim:

```ts
import {InMemoryRunner, LlmAgent} from '@google/adk';

const assistant = new LlmAgent({
  name: 'travel_assistant',
  model: 'gemini-flash-latest',
  instruction: 'Answer questions about the travel plans of the user.',
});

const runner = new InMemoryRunner({agent: assistant, appName: 'travel'});

const session = await runner.sessionService.createSession({
  appName: 'travel',
  userId: 'user_1',
});

let reply = '';
for await (const event of runner.runAsync({
  userId: 'user_1',
  sessionId: session.id,
  newMessage: {role: 'user', parts: [{text: 'Where am I staying in Lisbon?'}]},
})) {
  const text = event.content?.parts?.[0]?.text;
  if (text) {
    reply += text;
  }
}
```

Key facts from the same guide and the shipped types:

- `Runner` needs a `sessionService` (the only required service). `InMemoryRunner` "supplies in-process implementations of all three" (session, artifact, memory) and is meant for tests and prototypes. Its constructor is `{app?, agent?, appName?, plugins?, resumabilityConfig?}` (`dist/types/runner/in_memory_runner.d.ts`).
- `runAsync` throws `SessionNotFoundError` if the session doesn't exist, unless you construct the `Runner` with `autoCreateSession: true` (runner guide, "How it works" step 2; `RunnerConfig.autoCreateSession` in `dist/types/runner/runner.d.ts`).
- **`runEphemeral({userId, newMessage})`** is the one-off variant: "The runner creates a session and deletes it in a `finally`" and "nothing accumulates when it is called in a loop" (runner guide, methods table). This fits a stateless `/api/agent` route handler. Its JSDoc example is in `dist/types/runner/in_memory_runner.d.ts`.
- There is no synchronous `run`. Every entry point is an async generator (runner guide).
- `runAsync` accepts `abortSignal` (types). Pass `request.signal` from the route handler.
- Helpers exported from the package (`dist/types/common.d.ts` line 90): `isFinalResponse(event)`, `stringifyContent(event)` (joins all non-thought text parts), and `getFunctionCalls(event)` / `getFunctionResponses(event)` (useful for recording which tools the agent cited). `isFinalResponse` returns true for a non-partial event with no function calls or responses (`dist/esm/events/event.js` lines 28–33).

### Using it in a Next.js App Router route handler

No official Next.js sample exists in adk.dev or adk-js, and a GitHub issue search of `google/adk-js` for "next.js", "nextjs" and "serverExternalPackages" returned no Next.js-specific issue (https://api.github.com/search/issues?q=repo:google/adk-js+nextjs). The handler below is **my own composition** of the official pieces above, not an official sample:

```ts
// src/app/api/agent/route.ts  (sketch, composed from the runner guide + FunctionTool types)
import {FunctionTool, InMemoryRunner, LlmAgent, isFinalResponse, stringifyContent} from '@google/adk';
import {z} from 'zod';
import {getTotals} from '@/lib/agent/tools';

export const runtime = 'nodejs'; // already the default; see the Next.js note below

const getTotalsTool = new FunctionTool({
  name: 'getTotals',
  description: 'Returns Scope 1 and Scope 2 totals (tCO2e) for a reporting period. Read-only.',
  parameters: z.object({period: z.string().describe('Reporting period id, e.g. FY2025')}),
  execute: async ({period}) => getTotals(period),
});

const agent = new LlmAgent({
  name: 'questionnaire_agent',
  model: process.env.GEMINI_MODEL!,           // read from config, not code
  instruction: 'Answer only from tool results. If a tool has no data, answer "needs data".',
  tools: [getTotalsTool],
});
const runner = new InMemoryRunner({agent, appName: 'carbonsutra'});

export async function POST(req: Request) {
  const {question} = await req.json();
  let answer = '';
  for await (const event of runner.runEphemeral({
    userId: 'demo',
    newMessage: {role: 'user', parts: [{text: question}]},
  })) {
    if (isFinalResponse(event)) answer += stringifyContent(event);
  }
  return Response.json({answer});
}
```

### Known Next.js bundling issues

- Next.js bundles dependencies used in Route Handlers by default. `serverExternalPackages` opts a package out so it loads through native Node.js `require`. The option went stable in v15.0.0 (renamed from `serverComponentsExternalPackages`). Source: https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages (lastUpdated 2026-11-21).
- Next.js's built-in auto-external list on that page **includes `firebase-admin` and `@mikro-orm/core`** (an ADK dependency) but **not `@google/adk` or `@google/genai`**. Adding `firebase-admin` again is harmless but redundant. `@google/adk` has to be added by hand:

  ```js
  // next.config.js
  const nextConfig = { serverExternalPackages: ['@google/adk'] };
  module.exports = nextConfig;
  ```

- Why the ADK is a bundling risk (from the adk-js issue tracker):
  - https://github.com/google/adk-js/issues/36 (closed). In bundled environments, `instanceof BaseLlm` failed across copies of the class, giving "No model found for {agent_name}". It was fixed by a duck-typing fallback in PR #35. This shows class-identity checks break when the package gets bundled or duplicated.
  - https://github.com/google/adk-js/issues/610 (closed, fixed in PR #618). `exports` had no `browser` condition, so bundlers resolved the Node build, which pulls in `fs`, `path`, `http`, `zlib`. Never import `@google/adk` from a Client Component.
- The ADK pulls in a large dependency tree (OpenTelemetry SDKs, winston, `@mikro-orm/core`, `@google-cloud/vertexai`, `@a2a-js/sdk`, etc.; see `dependencies` in the registry metadata), so keeping it external also shortens build time.
- Route segment `runtime` defaults to `'nodejs'`; `'edge'` is deprecated (https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config). Don't use Edge for ADK routes.

---

## 2. Google Gen AI SDK for JS (`@google/genai`)

| Item | Value | Source |
|---|---|---|
| Latest version | **3.8.0** (published 2026-12-08); `next` = 2.9.0-rc.0 | https://registry.npmjs.org/@google/genai |
| Repo | https://github.com/googleapis/js-genai | registry metadata |
| Node engines | `>=22.0.0` | `engines` in the 3.8.0 `package.json`; README: "Starting from SDK version 3.0.0, Node.js version 22 or later is required." |
| Env var for the key | `GOOGLE_API_KEY` or `GEMINI_API_KEY`. If both are set, `GOOGLE_API_KEY` wins, with a console warning | `getApiKeyFromEnv()` in `dist/node/index.mjs` of the 3.8.0 tarball |

Note: the version number 3.8.0 is unrelated to the model `gemini-3.8-flash`. Both happen to exist (see section 3).

**Important API change:** the js-genai README now says: "**Use the Interactions API for new code.** `ai.interactions.create()` is the standard interface ... `ai.models.generateContent()` is the legacy API and remains fully supported for existing code." (https://github.com/googleapis/js-genai/blob/main/README.md, top tip). All examples on the Gemini API docs pages (structured output, documents) now use `interactions.create`. The `generateContent` + `config.responseMimeType` + `responseJsonSchema` path is still in the 3.8.0 types and the official samples, so both are shown below. Pick one and use it everywhere.

### Structured output

**Option A: `generateContent` (legacy, fully supported).** Official sample, verbatim except for the parts that pick Vertex or the Developer API (https://github.com/googleapis/js-genai/blob/main/sdk-samples/generate_content_with_response_schema_accept_json_schema.ts):

```ts
import {GoogleGenAI} from '@google/genai';
import {z} from 'zod';
import {zodToJsonSchema} from 'zod-to-json-schema';

const ai = new GoogleGenAI({vertexai: false, apiKey: GEMINI_API_KEY});

const zodSchema = z.object({
  ingredients: z.array(z.string()).describe('Ingredients of the recipe'),
  timeItTook: z.string().describe('Time it took to cook the recipe'),
  recipeName: z.string().describe('Name of the recipe'),
});

const schemaToBeProcessed = zodToJsonSchema(zodSchema) as Record<string, unknown>;
schemaToBeProcessed['propertyOrdering'] = ['timeItTook', 'recipeName', 'ingredients'];

const response = await ai.models.generateContent({
  model: MODEL_FLASH_LITE,
  contents: 'List 3 popular cookie recipes.',
  config: {
    responseMimeType: 'application/json',
    responseJsonSchema: schemaToBeProcessed,
  },
});
console.debug(response.text);
```

From the `GenerateContentConfig` JSDoc in `dist/genai.d.ts` (3.8.0, around lines 7620–7647):
- `responseJsonSchema` "accepts JSON Schema. If set, `response_schema` must be omitted, but `response_mime_type` is required." Supported keywords are `$id $defs $ref $anchor type format title description enum items prefixItems minItems maxItems minimum maximum anyOf oneOf properties additionalProperties required`, plus non-standard `propertyOrdering`.
- `responseSchema` takes the OpenAPI-3.0-subset `Schema` type. Its JSDoc says "If `response_schema` doesn't process your schema correctly, try using `response_json_schema` instead."

**Option B: Interactions API (recommended for new code).** From the README "Structured output" section and https://aistudio.google.com/docs/structured-output:

```ts
const interaction = await ai.interactions.create({
  model: 'gemini-4-hydrogen',
  input: prompt,
  response_format: { type: 'text', mime_type: 'application/json', schema: recipeJsonSchema },
});
const recipe = recipeSchema.parse(JSON.parse(interaction.output_text));
```

**Passing a Zod schema.**
- Zod 4 has native `z.toJSONSchema(schema)` ("Introduced in `zod@4.0`"; https://github.com/colinhacks/zod/blob/main/packages/docs/content/json-schema.mdx, rendered at https://zod.dev/json-schema). Latest `zod` is 4.6.7 (https://registry.npmjs.org/zod/latest). Use `z.toJSONSchema(G1ExtractionSchema)` as `responseJsonSchema`.
- `zod-to-json-schema` (latest 3.25.2) is deprecated: "As of November 2025, this project will no longer be actively maintained. Zod v4 natively supports generating JSON schemas" (https://github.com/StefanTerdell/zod-to-json-schema README). It accepts Zod 4 as a peer only "so long as you still provide v3-schemas". **With Zod 4 schemas, use `z.toJSONSchema`, not the library the official sample uses.**
- Server-side limits (https://aistudio.google.com/docs/structured-output, "Limitations"): `minLength`, `maxLength`, `minProperties`, `maxProperties`, `uniqueItems` and `contains` are silently stripped, so Zod's `.min()` on strings isn't enforced. `minItems`/`maxItems` are enforced. Very large or deeply nested schemas are rejected with `400 INVALID_ARGUMENT`. Always re-validate with Zod `.parse()`; the docs say to do this too.

### Image or PDF as inline base64

`generateContent` form, from the official sample https://github.com/googleapis/js-genai/blob/main/sdk-samples/interactions_multimodal_input_text_and_image_with_generate_content.ts:

```ts
const base64Image = Buffer.from(arrayBuffer).toString('base64');
const generateContentResponse = await ai.models.generateContent({
  model: MODEL_FLASH_LITE,
  contents: [{
    role: 'user',
    parts: [
      {text: 'What is this landmark?'},
      {inlineData: {mimeType: 'image/png', data: base64Image}},
    ],
  }],
});
```

For a PDF, the same `inlineData` part with `mimeType: 'application/pdf'` is the `generateContent` equivalent. That's inferred from the `Part.inlineData` blob type (`dist/genai.d.ts`); I found no verbatim JS `generateContent` PDF sample. The Interactions API form, verbatim from the README "PDF, audio, and video input":

```ts
const pdfData = fs.readFileSync('document.pdf').toString('base64');
const interaction = await ai.interactions.create({
  model: 'gemini-4-hydrogen',
  input: [
    {type: 'text', text: 'Summarize the PDF, then list action items from the audio.'},
    {type: 'document', data: pdfData, mime_type: 'application/pdf'},
  ],
});
```

(Images use `{type: 'image', data, mime_type: 'image/png'}`, per the README "Image input".)

Limits:
- Inline image data limits total request size to 20 MB (https://aistudio.google.com/docs/image-understanding, "Passing inline image data").
- Documents: "Up to 50 MB per file, 1,000 pages per PDF ... These limits apply to both inline data and Files API uploads" (https://aistudio.google.com/docs/document-processing, limitations section).

### Function calling (fallback if the ADK fails)

`generateContent` form, official sample (https://github.com/googleapis/js-genai/blob/main/sdk-samples/generate_content_with_function_calling_accept_json_schema.ts), Developer-API branch:

```ts
import {FunctionCallingConfigMode, GoogleGenAI} from '@google/genai';
const response = await ai.models.generateContent({
  model: MODEL_FLASH_LITE,
  contents: 'Dim the lights so the room feels cozy and warm.',
  config: {
    tools: [{
      functionDeclarations: [{
        name: 'controlLight',
        description: 'Set the brightness and color temperature of a room light.',
        parametersJsonSchema: zodToJsonSchema(z.object({brightness: z.number(), colorTemperature: z.string()})),
        responseJsonSchema: zodToJsonSchema(z.object({status: z.string()})),
      }],
    }],
    toolConfig: {functionCallingConfig: {mode: FunctionCallingConfigMode.ANY, allowedFunctionNames: ['controlLight']}},
  },
});
console.debug(response.functionCalls);
```

The README's four steps are: declare → call `generateContent` → run your function from the returned `FunctionCall` → send back a `FunctionResponse`, "with history, easier in `ai.chat`". README warning: the next major version will stop automatic function calling (AFC) from working in direct `Models.generateContent` calls; it will only work through `Chats`. The Interactions form, from the README "Function calling" section, loops over `interaction.steps` with `step.type === 'function_call'`, then calls `interactions.create` again with `previous_interaction_id` and `{type: 'function_result', name, call_id, result}` items.

---

## 3. Current Gemini model IDs (Gemini API)

`https://ai.google.dev/gemini-api/docs/models` now returns **301 → https://aistudio.google.com/docs/models**. Fetched 2026-12-10.

**Does `gemini-3.8-flash` exist? Yes.** It's listed as model code `gemini-3.8-flash` with a **Stable** badge, described as "Our previous-generation Flash model for software engineering, autonomous agents, and complex enterprise workflows" (models page, Gemini 3 section and "All Gemini 3 models" table). Its model page (https://aistudio.google.com/docs/models/gemini-3.8-flash) lists inputs "Text, Image, Video, Audio, and PDF", output Text, function calling and structured outputs supported, and "Latest update: September 2026". The deprecations page (https://aistudio.google.com/docs/deprecations) lists it as released September 2, 2026, "No shutdown date announced". Requests to the deprecated `gemini-2.5-pro` and `gemini-3.7-flash` now route to `gemini-3.8-flash`. The plan's string is valid, but it's no longer the newest fast model.

Flash-family model codes on the models page (text-output models first):

| Model code | Status on the page |
|---|---|
| `gemini-3.8-flash` | Stable ("previous-generation Flash") |
| `gemini-3.6-flash` | Stable ("previous-generation Flash") |
| `gemini-3.5-flash-lite` | Stable |
| `gemini-3.1-flash-lite` | Stable (deprecations page: shutdown May 7, 2027 → `gemini-3.5-flash-lite`) |
| `gemini-3-flash-preview` | Preview |
| `gemini-2.5-flash` | Deprecated; requests route to `gemini-3.5-flash-lite` |
| `gemini-2.5-flash-lite` | "not deprecated ... served until further notice", limited to existing users |
| `gemini-flash-latest` | "Latest" alias, hot-swapped with each release, 2-week email notice (models page, "Latest" naming section) |

Specialised flash variants (not for this use): `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`, `gemini-3.1-flash-image`, `gemini-3.1-flash-lite-image`, `gemini-3.1-flash-live-preview`, `gemini-3.1-flash-tts-preview`, `gemini-omni-1.2-flash`, `gemini-omni-1.1-flash`, `gemini-2.5-flash-image`, `gemini-2.5-flash-native-audio-preview-12-2025`, `gemini-2.5-flash-preview-tts`.

**Newer, non-"flash" generation:** Gemini 4 models are `gemini-4-carbon`, `gemini-4-neon` and `gemini-4-hydrogen` (`gemini-4-argon` is deprecated; it routes to carbon from Dec 15, 2026). The "Latest Gemini models" page (https://aistudio.google.com/docs/latest-model) says: "Start with `gemini-4-hydrogen` for fast, dependable coding, agentic workflows, and multimodal knowledge work." It lists Hydrogen at $1.50 / $7.50 per 1M tokens, "Fast", supporting function calling and structured outputs, and taking PDFs. The js-genai README examples use `gemini-4-hydrogen`. Hydrogen is effectively the successor to the Flash tier, though it isn't named "flash". **Recommendation:** keep `GEMINI_MODEL` configurable; `gemini-3.8-flash` (stable) and `gemini-4-hydrogen` are both valid. Check free-tier availability in AI Studio, which this research didn't cover.

---

## 4. Firebase App Hosting

Source: https://firebase.google.com/docs/app-hosting/configure ("Set and update environment variables and secrets", "Manage variables and secrets in apphosting.yaml", "Store and access secret parameters").

### `apphosting.yaml` syntax (verbatim example from the docs)

```yaml
env:
  # Standard environment variables
  - variable: PUBLIC_API_URL
    value: https://api.example.com
    availability:
      - BUILD
      - RUNTIME
  - variable: FEATURE_FLAG_NEW_UI
    value: "true"
  # Secret references backed by Cloud Secret Manager
  - variable: DATABASE_URL
    secret: projects/PROJECT_ID/secrets/db-connection-string/versions/latest
  - variable: GEMINI_API_KEY
    secret: myGeminiApiKeySecret@1
```

- Fields: `variable` (env name), `value` (plain text), `secret` (short name, `name@version` to pin, or full resource path), and `availability` (`BUILD`, `RUNTIME`, or both).
- "This is also the default behavior for entries defined in apphosting.yaml unless you narrow the scope using the availability property", meaning both BUILD and RUNTIME by default.
- By default a secret is pinned to the latest version that existed when the backend was built.
- The Firebase console overrides `apphosting.yaml` when both set the same key. Precedence: console → `apphosting.<env>.yaml` → `apphosting.yaml` → Firebase system vars.
- "Never expose secrets to client-side bundles. Do not prefix secret variable keys with public browser prefixes such as NEXT_PUBLIC_." `NEXT_PUBLIC_*` values need `BUILD` availability to be inlined.
- `FIREBASE_CONFIG` is set automatically at build and runtime, so `initializeApp()` in the Admin SDK works with no arguments. `FIREBASE_WEBAPP_CONFIG` is build-only.

For this project: `GEMINI_API_KEY` → `secret:` with `availability: [RUNTIME]` (the build doesn't need it); `GEMINI_MODEL` → `value:`.

### CLI to create a secret

```bash
firebase apphosting:secrets:set GEMINI_API_KEY
```

"You can create secrets with the Firebase CLI command `firebase apphosting:secrets:set`, and you'll be prompted to add necessary permissions. This flow gives you the option to automatically add the secret reference to apphosting.yaml." If the secret was created in the Cloud console or with gcloud instead, grant access with `firebase apphosting:secrets:grantaccess SECRET_NAME`. Both are from the configure page, "Store and access secret parameters".

### Blaze plan

**Yes, required.** "App Hosting requires a project that's on the pay-as-you-go Blaze pricing plan." (https://firebase.google.com/docs/app-hosting/costs). The get-started page also says: "If prompted, upgrade to the pay-as-you-go Blaze pricing plan to use App Hosting." (https://firebase.google.com/docs/app-hosting/get-started).

### Runtime note relevant to the SDK

App Hosting supports "Node.js 22 and higher" (even-numbered versions only), and the version must be compatible with `engines` in `package.json` (https://firebase.google.com/docs/app-hosting/frameworks-tooling). `@google/genai@3.x` needs Node ≥ 22, so set `"engines": {"node": "22"}` (or 24). App Hosting also refuses to deploy without a lock file (same page).
