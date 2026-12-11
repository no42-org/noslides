# noslides sample demo

Duration: 10m

## 01. Blank Slate | Show empty directory

```bash
ls -la
```

> PAUSE 1.5s, calm smile

No slides today.
We're starting with an empty directory and building this live.

## 02. Core Primitive | Inspect minimal config

```bash
cat config.yaml
```

> PAUSE 2.5s, let the audience read

Here's the smallest config that actually works.
Fifteen lines you can read in five seconds.

## 03. Deploy | Apply config

```bash
acme deploy -f config.yaml
```

> WAIT for the green Ready line

Under two hundred milliseconds.
No manual networking, no glue scripts.

## 04. Break It | Simulate packet drop

```bash
acme chaos --drop-traffic 50%
```

> PAUSE 2s, watch the retries

Anybody can show a happy path on stage.
Let's pull the plug and watch how it handles trouble.
