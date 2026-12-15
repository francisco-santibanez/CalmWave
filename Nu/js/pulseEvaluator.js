export const evaluatePulse = (bpm, baseline, activityOffset = 0) => {
  const contextualBaseline = baseline + activityOffset;
  const difference = bpm - contextualBaseline;
  const percentage = (difference / contextualBaseline) * 100;

  if (percentage >= 25) {
    return {
      level: "high",
      label: "Avvikelse från baslinje",
      support: "Stöd kan vara lämpligt",
      supportNeeded: true,
      guidance: "Pulsnivån avviker tydligt från elevens baslinje. Använd uppgiften som underlag för en lugn samtals-/pausmöjlighet.",
      title: "Ge utrymme",
    };
  }

  if (percentage >= 12) {
    return {
      level: "elevated",
      label: "Något avvikande",
      support: "Följ upp",
      supportNeeded: true,
      guidance: "Pulsen ligger något över elevens vanliga nivå. Håll en extra koll på hur eleven mår.",
      title: "Följ pulsen",
    };
  }

  return {
    level: "calm",
    label: "Normal nivå",
    support: "Ingen extra insats",
    supportNeeded: false,
    guidance: "Pulsnivån är inom elevens individuella norm.",
    title: "Titta efter",
  };
};
