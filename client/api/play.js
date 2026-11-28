import { GET, PATCH } from '@vanilla-bean/components';

// Polled while a scorecard is on screen; never cached, it is the table's latest
export const getPlay = async options => await GET('/api/play', { cache: false, ...options });

export const patchPlay = async (ops, options) => await PATCH('/api/play', { body: { ops }, ...options });
