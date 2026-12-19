// These feeds all have a full snapshot query on mount. Progress, lifecycle
// and one-shot events must keep flowing even with no visible activity panel.
export const activityChannels: readonly string[] = ['relay:log', 'proxy:log', 'proxy:status', 'log:appended']
