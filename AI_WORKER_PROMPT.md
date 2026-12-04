# PrintMesh AI worker prompt

Read `AGENTS.md` before inspecting or editing the project. It is the shared handoff for every AI and contains architecture, current status, deferred verification, roadmap, safety rules, and the required progress-log format.

Work one focused checkpoint at a time. Inspect `git status --short`, preserve unrelated changes and untracked instruction files, implement the smallest safe change, run focused ESLint/TypeScript checks, commit and push, then update `AGENTS.md`. Report the exact commit, files, behavior, tests, user verification steps, and remaining work. Stop at that checkpoint. Do not loop, repeatedly reread files, run unrelated investigations, or begin the next roadmap item before verification.

For Supabase schema/RPC changes, explain the required SQL migration and tell the user to run its SQL contents in Supabase. Keep owner diagnostics exact, but keep public customer/merchant errors safe. Never delete stores with print history; use archive/unarchive. Preserve the 24-hour auth session and 14-second cancellation behavior unless explicitly changed by the user.
