// Everything in site/pricing.json with its own price: text models plus the lists behind single actions.
export const LISTS = ["models", "imageModels", "voiceModels", "transcriptionModels", "videoModels", "decisionModels", "searchPrices"];
export const pricedItems = pricing => LISTS.flatMap(k => pricing[k] || []);
