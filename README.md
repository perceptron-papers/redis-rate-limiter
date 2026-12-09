# Redis rate limiter

A Floo app whose API sits behind a fixed-window rate limiter backed by managed Redis, with an in-app benchmark endpoint for Redis command latency.

The code behind the Perceptron Papers paper [Redis rate limiter](https://perceptronpapers.com/posts/redis-rate-limiter), published here automatically when an editor approved the submission. What is in this repo is the validated tree from the submitted archive, not the raw archive: the exact files the desk's validation extracted, scanned and hashed.

- Article: https://perceptronpapers.com/posts/redis-rate-limiter
- Runs on: Node 22, Floo (hosted deploy, managed Redis)
- Perceptron submission abdd7f17-def7-4901-b863-fdf4932a2950 (marker line: repo publishing checks for it, do not remove)

## Validation

Archive code.zip, sha256 9c3dac48dad05985..., validated 2026-12-09T04:57:32.053Z. 7 files in the validated tree.

- extract: passed. 7 files extracted under the size and path guards; 0 entries excluded.
- secret scan: passed. No known secret patterns or secret-bearing filenames in the extracted files.
- structure: passed. No package.json at the archive root.
- build smoke: skipped. Submitted code is never executed in the web service. Install, build and run checks belong to a sandbox runner, which is not wired in yet.

## Run it

See the files at the root of this repo and the paper for how the code runs.
