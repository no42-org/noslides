# Releasing

noslides has no build step and no release pipeline.
A release is a git tag on `main` and a GitHub release with curated notes.
Nothing is built, signed or uploaded: the release is the source tree at the tag.

## Versions

Versions follow [Semantic Versioning](https://semver.org/).
The commit types since the last tag decide the next version:

| Commits since the last tag | Next version |
| --- | --- |
| A breaking change (`!` or a `BREAKING CHANGE:` footer) | Major |
| At least one `feat` | Minor |
| Anything else | Patch |

Before `1.0.0` a breaking change raises the minor version.

## Cut a release

1. Run the tests on an up-to-date `main`. All must pass.

   ```sh
   node --test tests/
   ```

2. Set the version in the cockpit footer in `index.html`, in the line `<span>Version: X.Y.Z</span>`.
3. Commit as `chore(release): vX.Y.Z` on a branch, open a pull request and merge it.
4. Tag the merged commit and push the tag.

   ```sh
   git switch main && git pull
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin vX.Y.Z
   ```

5. Publish the GitHub release with the notes.

   ```sh
   gh release create vX.Y.Z --title vX.Y.Z --notes-file notes.md
   ```

Between releases the footer on `main` shows the last released version.
