# Agent instructions

## Commits

After completing each feature or fix prompt, commit the work before reporting back. Do not wait to be asked.

- Make one commit per prompt. If the prompt changed no files, do not commit.
- Commit only the changes made for that prompt. Leave unrelated changes uncommitted.
- Do not push unless asked.
- Use [Conventional Commits](https://www.conventionalcommits.org/):

  ```
  <type>[optional scope]: <description>
  ```

  - Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
  - Write the description in the imperative, lower case, with no final period.
  - Add a body when the reason for the change is not obvious.
  - Mark breaking changes with `!` after the type or scope and a `BREAKING CHANGE:` footer.

  Example: `fix: keep the chosen volume when a video loops`
