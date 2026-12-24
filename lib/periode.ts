// Les dates de don saisies sans heure sont enregistrées à minuit UTC.
export function periode(year: number) {
  return {
    gte: new Date(Date.UTC(year, 0, 1)),
    lt: new Date(Date.UTC(year + 1, 0, 1)),
  };
}
