# Indonesia HSC Economics

Open `index.html` to read the site. Use the deployed site or a local HTTP server to test notes and checkpoints across pages. The Revision notes, Practice essay and assessment writing guide are linked on the home screen. Unseen questions and PDEEAL plans are grouped by objective combination. Use Copy essay on the practice page to paste the prose response into Google Docs, or Copy with PDEEAL labels to copy the scaffold. The indicator guide in Revision notes explains how to scope an unseen question using real GDP, GNI, HDI and environmental measures.

## Study workspace

Open **Economic growth**, **Economic development** or **Environmental sustainability** to study the topic and mark checkpoints. The **Syllabus** page reflects the linked checkpoint colours. Select text on a study page and choose a colour to save it to **Notebook**, where you can also write your own notes.

The site saves locally on each device. See [Supabase setup](SUPABASE.md) to enable private sync using your existing project. A backup can be downloaded from Notebook.

## Essay structure

Use PDEEAL for each body paragraph: Point, Define, Example, Explain, Analyse, Link. Keep introductions and conclusions focused on the overall judgement. Use Explain to trace how the dated example affects the outcome in the question.

## Deploy on Vercel

1. Extract the ZIP. Replace the old website files in the branch Vercel deploys from with the contents of a clean extraction. `index.html` and `vercel.json` should be side by side at the top level of that branch.
2. In Vercel, open **Project Settings → Build and Deployment**. Set **Root Directory** to the folder that contains both files. Leave it at the repository root if both files are at the top level. The included configuration selects the **Other** preset, skips installation and build, and serves that directory.
3. After the new commit deploys, open **Deployments → newest Ready deployment → Visit**. Open the hostname directly to reach the homepage.

If you still see a 404, check that the newest deployment shows your new Git commit and that its **Output** tab lists `index.html`. Record the latest deployment URL so you can check the exact host and path.

[Vercel’s 404 troubleshooting guide](https://vercel.com/kb/guide/why-is-my-deployed-project-giving-404)
