# Exam Portal

Online examination portal (Next.js 15 + MongoDB).

## Run

```bash
npm install
npm run dev        # http://localhost:3000
# or for production
npm run build && npm start
```

Configuration lives in `.env.local` (never commit it):

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `MONGODB_DB` | Database name (default `exam_portal`) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Administrator login (default `admin` / `admin@1234`) |
| `SESSION_SECRET` | Secret for signing admin sessions. Set a long random value in production. |
| `NEXT_PUBLIC_TURN_URL` / `NEXT_PUBLIC_TURN_USERNAME` / `NEXT_PUBLIC_TURN_CREDENTIAL` | Optional TURN relay for live camera monitoring when candidates are behind strict firewalls. |

In MongoDB Atlas, the server's IP address must be allowed under **Network Access**.

## Features

- **Candidates** enter name and employee ID, then choose Paper 1 (Technical) or Paper 2 (Safety).
- Each candidate gets a random selection of questions with shuffled options. Questions held by candidates currently sitting the same paper are avoided, so people sitting at the same time get different questions (keep the bank several times larger than the paper size).
- Answers can be selected up to the configured limit (default 3). After that the answer is locked.
- Switching tabs, minimising or leaving the page submits the paper automatically. Time-outs also submit automatically.
- After submitting, candidates see their score and can review their answers against the correct ones. Once both papers are complete they can download a PDF marks sheet. It shows marks only, with no questions or answers.
- **Administrators** (profile icon on the welcome screen) can add, edit, select, move and delete questions, bulk-import 50+ questions from pasted text or CSV, change pass marks, paper size, time limits and rules, and view full history. They can download each candidate's detailed PDF report, export everything to CSV, and delete a record so a candidate can retake a paper.
- **Live camera monitoring** (Settings → Live camera monitoring). When on, candidates must allow camera access before starting and keep the camera on; they see a small preview beside the paper. Administrators watch every candidate live under **Live monitoring**. Video goes browser to browser over WebRTC. It is never uploaded, recorded or stored; the server only relays the short connection handshake. Camera access needs HTTPS (or `localhost`).
