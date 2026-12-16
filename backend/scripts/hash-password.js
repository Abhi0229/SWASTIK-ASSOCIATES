const readline = require('readline');
const bcrypt = require('bcryptjs');

function promptPassword(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    if (process.stdin.isTTY) {
      rl.stdoutMuted = true;
      const origWrite = rl._writeToOutput;
      rl._writeToOutput = function (stringToWrite) {
        if (rl.stdoutMuted && !stringToWrite.startsWith(question)) {
          rl.output.write('*');
        } else {
          origWrite.call(rl, stringToWrite);
        }
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (process.stdin.isTTY) process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const password = await promptPassword('Enter new admin password: ');
  if (!password || password.length < 8) {
    console.error('Password must be at least 8 characters long.');
    process.exit(1);
  }
  const hash = await bcrypt.hash(password, 12);
  console.log('\nAdd this to your environment variables as ADMIN_PASSWORD_HASH:');
  console.log(hash);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
