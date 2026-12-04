// Runs the opt-in Firebase integration tests on any OS.
// `RUN_FIREBASE_INTEGRATION=1 jest ...` only works in macOS/Linux shells, so the
// variable is set here instead. Extra arguments are passed through to Jest.
process.env.RUN_FIREBASE_INTEGRATION = '1';

require('jest')
  .run(['--runInBand', 'src/models/api/__tests__/firebase.integration.test.ts', ...process.argv.slice(2)])
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
