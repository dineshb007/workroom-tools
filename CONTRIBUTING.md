# Contributing to Workroom

Start with the smallest fictional input that demonstrates a problem. Explain what you expected, what happened, your OS and browser or Node version. Never submit a real calendar feed URL, customer CSV, unpublished subtitle file, client message, prompt containing secrets or a screenshot with personal information.

[Share a problem](https://dineshb007.github.io/workroom-tools/problems/#share) to preview your message before posting. Public submissions are GitHub issues. Other readers can see them. Please keep confidential client, medical and financial details out of reports.

Keep the processing functions independent of the UI. Add a happy path, a boundary and a rejection test under `tests/`. Run `npm test` and `npm run build`, then open the example at narrow and wide widths. Check that inputs remain local, errors clear the previous export and keyboard access still works. Tiny improvements to documentation and examples are welcome.

For a private question or a security-sensitive issue, use the [private contact form](https://dineshb007.github.io/workroom-tools/problems/?type=private#share) to arrange a private report. Avoid posting the details publicly. There is no paid bounty or guaranteed response time.
