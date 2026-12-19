# SKVK Resume Studio 4.6.0

Deploy the dashboard and install the matching extension together. This build uses the existing MongoDB resume and job collections. No migration is required.

## Local setup

Use Node 24. Run npm ci in this directory, copy .env.example to .env and supply the variables below. Start MongoDB, run npm start and open http://localhost:4000. Create a user and import or edit a resume. In My resumes choose Tailor, or open Resume Studio from Job Tracker.

## GitHub and Vercel

1. Unpack the project. Commit the contents with package.json and vercel.json at the repository root. Keep .env and node_modules out of Git.
2. Import the repository into Vercel. Use the repository root and the included vercel.json. Leave the framework as Other and avoid overriding the output directory. The Express handler lives in api/index.js. Static pages and export fonts are included.
3. Set the following variables under project settings for Production and any Preview environment you intend to use. Ensure your MongoDB database accepts connections from the deployment.
4. Deploy. Check /api/health on the deployed host and test sign-in, resume upload, Studio and both export types. After environment changes redeploy. Configure the extension with the same HTTPS origin.

| Variable | Use |
| --- | --- |
| MONGODB_URI | Required database URI with credentials for the app database |
| JWT_SECRET | Required private random signing secret. Keep the existing value for session continuity. For a new install generate one with openssl rand -hex 32 |
| GROQ_API_KEY | Required for AI editing, posting enrichment and AI letters. Server only |
| GROQ_MODEL | Optional Groq chat model. The example uses openai/gpt-oss-120b. Choose one available to your account |
| PORT | Local development defaults to 4000 |

## Workflow

Follow browser-extension/README.md for Chrome. The job panel shows up to three highlights and three qualifications drawn from posting text. Missing details stay unfilled. Open Studio to inspect the analysis.

Low promotes up to three matching skills, reviews the summary and selects the best bullet per role. Medium selects up to eight skills and three bullets per role. High prioritizes up to 20 verified skills and ranks all eligible bullets. Each level preserves the rest of the resume. The AI request includes up to 22 selected lines across roles. Only Groq can suggest edits and ordering. Studio checks the proposed changes against the source and rejects changes that reduce its estimated score. No change is proposed for an unchanged section. Review individually or choose Apply all next to Tailor resume. Use Reset to restore the source. Classic is the initial style. Download opens a separate tab with six previews of the draft as it was when you clicked Download. Reopen it after additional edits. Choose a template and adjust type size, font and spacing before PDF or Word export. Zoom affects only the screen. Switching source resumes or resetting returns to Classic. The Professional style is hidden from selection. The backend preserves it for previously saved snapshots.

Click the resume to edit that section. Done keeps the edits. Cancel restores the whole draft and suggestions from when the editor opened. Reset immediately restores the source without confirmation. Yellow marks applied summary text, prioritized skills, rewritten bullets and new entries. The headline displays only the job title. The highlights stay out of exports. The server computes updated pages after a short pause. Studio needs a connection to the deployed backend. PDF export and preview share layout coordinates and bundled fonts. Word can repaginate differently.

The extension checks open shadow roots, visible same-origin frames, structured job data and posting containers. Groq must select the displayed fields and skills from posting text and metadata. If analysis fails, retry the request. Groq selects row IDs so that supporting quotes retain the employer’s wording. The extension validates selections against the current description and retains up to three highlights and qualifications. Some cross-origin job embeds offer a link to open the original posting. Browser-restricted pages, closed components, inaccessible frames and hidden job text may still require opening the job directly or pasting details.

Each run uses the stored source resume. Manual edits are included immediately. Suggestions affect the score and exports only after acceptance. Apply all immediately overwrites manual changes in the affected sections and opens the editor. Use Tailoring to return to job details. Download before closing the tab.

With a Groq key configured, posting analysis sends job text to Groq. Tailoring sends job text, the summary, skill matches, confirmed skills, role titles and selected resume bullets. Cover letters use resume details. If Groq is unavailable, tailoring stops and the draft stays unchanged. Check every proposed statement. Automated checks cannot establish factual accuracy.

## Understanding the analysis

For extension postings the AI selects up to 20 verified skills shared across Studio and the panel. For pasted descriptions the keyword percentage counts up to 20 distinct core skills ranked before comparing resumes. Explicit requirements and repeated responsibilities come first. With eight or more strong terms, examples and preferences stay outside the core list. Expand Hard skills in Studio to review other terms. Hover over a matched skill in the extension to see the posting and resume lines. The ≈ symbol marks related evidence. The overall estimate uses relative weights of 32 for skills, 10 for emphasis in the summary, first six skills and opening two bullets per role, 14 for dated experience, 12 for title, 8 each for degree level and work examples, 4 each for location and contact, 3 each for formatting and metrics, and 2 for length. Missing job criteria are excluded and remaining weights normalized. Required skill mentions receive weight 2, ordinary mentions 1 and preferred or example mentions 0.5. Evidence credit considers the strongest four terms for the summary, six for the leading skills and work evidence in the first two bullets of each role. Specific terms can satisfy broader requirements in one direction, such as Spark SQL for SQL. The estimated score is recomputed from accepted content. The projected value includes pending changes. Equivalent edits may produce no change. The estimate is withheld without recognizable skills, education or minimum experience. It cannot predict a specific employer's decision.

Dates use unique calendar months and the first experience entry is treated as most recent. Degree level does not establish field equivalence. Location compares city text. Validate alternatives and remote restrictions. Word count is approximate. The goal is 15 points above the original estimate, capped at 100. Only the measured change is reported. The job title check compares the applied target headline when present. Prior employment titles stay intact. Credibility measures support in work descriptions.

## Source map and checks

- api, routes, middleware and models contain the server, authentication and database code.
- public/studio.html, public/js/studio.js and public/css/studio.css implement the editor.
- public/js/atsScore.js provides the shared evidence and scoring logic. utils/studio.js validates suggestions. utils/document.js handles exports.
- browser-extension/content contains the posting parser and panel. Run node sync-extension.js after editing the shared Studio or scoring files.
- Run npm test. With Python Playwright and Chromium available, run python tests/extension_browser.py and python tests/studio_browser.py. Set CHROMIUM to the browser executable if needed. Tests use fixtures and substitute external services. The Studio browser test uses loopback port 4132.
