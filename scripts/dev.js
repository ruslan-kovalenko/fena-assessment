const { spawn } = require("child_process");

const children = [
  spawn("node", ["dist/src/main.js"], { cwd: "backend", stdio: "inherit" }),
  spawn("npm", ["run", "dev"], { cwd: "frontend", stdio: "inherit" }),
];

function stop() {
  for (const child of children) child.kill("SIGTERM");
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
