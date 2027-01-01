check:
    bun run check

fmt:
    bun run fmt

test:
    bun run test

# Sweep bloom, player and gesture seeds, then fuzz gesture sequences in the VM.
stress seed="42":
    blood pkg fetch
    blood test --release --tag simulation,fuzz --seeds {{quote(seed)}}:256
    blood test --tag fuzz --fuzz 4096

build:
    bun run build
