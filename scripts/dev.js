const { spawn } = require("child_process");

const children = [
  spawn("node", ["dist/src/index.js"], { cwd: "backend", stdio: "inherit" }),
  spawn("node", ["dist/src/worker/index.js"], { cwd: "backend", stdio: "inherit" }),
  spawn("npm", ["run", "dev"], { cwd: "frontend", stdio: "inherit" }),
];

function stop() {
  for (const child of children) child.kill("SIGTERM");
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
