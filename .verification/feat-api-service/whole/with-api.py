# Runs `pnpm dev:api` in a pseudo-terminal (as terminal A), waits until it listens, runs the
# given shell script (terminal B), then presses Ctrl-C and prints everything the API printed.
import os, pty, select, subprocess, sys, time
pid, fd = pty.fork()
if pid == 0:
    os.execvp("bash", ["bash", "-c", "pnpm dev:api; sleep 2"])
out = b""
def read(seconds):
    global out
    end = time.time() + seconds
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 0.2)
        if r:
            try: out += os.read(fd, 4096)
            except OSError: return
deadline = time.time() + 60
while b"Listening on" not in out and time.time() < deadline:
    read(0.5)
print("--- terminal B ---", flush=True)
code = subprocess.run(["bash", sys.argv[1]]).returncode
read(0.5)
os.write(fd, b"\x03")
read(6)
os.waitpid(pid, 0)
print("--- terminal A (after Ctrl-C) ---")
print("\n".join(l for l in out.decode(errors="replace").splitlines() if l.strip() and not l.startswith(">")))
sys.exit(code)
