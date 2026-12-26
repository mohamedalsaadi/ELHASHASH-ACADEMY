// Next 15.5 bundles a React build with a known bug (facebook/react #35821, fixed in #36134): when data arrives while React is
// already rendering, the wake-up is thrown away, and the page keeps showing the old state after a saved form until something
// else renders. This is the upstream fix, applied to that one line at build time. Next 16.3 has it: delete this file and the
// rule in next.config.ts on that upgrade. A different React makes the build stop here instead of going out unpatched.
const LOST = "? 0 === (executionContext & 2) && prepareFreshStack(root, 0)";
const KEPT = "? 0 === (executionContext & 2) ? prepareFreshStack(root, 0) : (workInProgressRootPingedLanes |= pingedLanes)";

module.exports = function reactPingFix(source) {
  if (source.split(LOST).length !== 2) throw new Error("scripts/react-ping-fix.cjs: React changed. Check whether it is still needed.");
  return source.replace(LOST, KEPT);
};
