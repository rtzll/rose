# Run both CI suites against the checked-in WebAssembly module and its sources.
check:
    bun run check
    blood pkg fetch
    blood check
    blood lint --dead
    blood test
    blood test --guard
    bun run test
    bun run build:production
    bun run test:browser

fmt:
    bun run fmt

# Run the fast WebAssembly regression tests without opening a browser.
test:
    bun run test

# Sweep bloom, player and gesture seeds, then fuzz gesture sequences in the VM.
stress seed="42":
    blood pkg fetch
    blood test --release --tag simulation,fuzz --seeds {{quote(seed)}}:256
    blood test --tag fuzz --fuzz 4096

build:
    bun run build
