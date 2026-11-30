# Render web workspace

Build the Dockerfile at backend/Dockerfile with repository-root build context. Start uses the Docker CMD. Configure PPT_BACKEND_TOKEN as a private service environment variable. Reserve that token for trusted operators. For team previews set PPT_WORKSPACE_TOKENS to a JSON object mapping each workspace ID (letters, digits, hyphens or underscores, up to 64 characters) to a separate random URL-safe secret of at least 32 and at most 128 characters. Issue each team only its ws1.WORKSPACE_ID.SECRET credential. It grants access to that team’s deck jobs and the competition catalog. Remove or replace its entry to revoke access. Shared workspace credentials cover everyone on that team.

The root path serves the workspace, /catalog/ serves the offline template gallery, /health returns readiness, and /backend mounts the authenticated v4 API. Each browser tab gets a workspace identifier. Drafts are held in SQLite at /tmp/pitchviva.sqlite by default. On a free service, download all exports before a restart or redeploy. A paid persistent volume or managed database is needed for durable hosted jobs.

Set OPENBLAS_NUM_THREADS=1 and OMP_NUM_THREADS=1 on small instances. The Dockerfile supplies them, along with the local render dependencies. This owner preview launches one worker with its HTTP process. Cloud research, text generation and stock API calls remain disabled.
