function nowIso() {
  return new Date().toISOString();
}

function plusHours(fromDate, hours) {
  return new Date(fromDate.getTime() + hours * 60 * 60 * 1000);
}

function isInRange(target, start, end) {
  if (!start || !end) return false;
  const t = target.getTime();
  return t >= new Date(start).getTime() && t <= new Date(end).getTime();
}

module.exports = {
  nowIso,
  plusHours,
  isInRange
};
