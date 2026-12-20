export function modelOptions(model) {
  const efforts = [
    ...new Set(
      (model.supportedReasoningEfforts ?? [])
        .map((item) => item.reasoningEffort)
        .filter((value) => typeof value === 'string' && value),
    ),
  ];
  const fallback = model.defaultReasoningEffort;
  if (!efforts.length && fallback) efforts.push(fallback);
  return {
    id: model.model,
    name: model.displayName || model.model,
    description: model.description,
    isDefault: model.isDefault,
    efforts,
    defaultEffort: efforts.includes('low') ? 'low' : efforts.includes(fallback) ? fallback : efforts[0],
  };
}

export function checkedEffort(model, requested) {
  const { efforts, defaultEffort } = modelOptions(model);
  if (requested === undefined) return defaultEffort;
  if (!efforts.includes(requested))
    throw new Error('Этот уровень рассуждения недоступен. Обновите список моделей.');
  return requested;
}
