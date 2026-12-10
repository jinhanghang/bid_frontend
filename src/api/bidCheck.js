import request from '@/utils/request'
export const listBidChecks = () => request.get('/bid-check')
export const createBidCheck = data => request.post('/bid-check', data, { timeout: 0 })
export const getBidCheck = id => request.get(`/bid-check/${id}`)
export const extractCheckRules = (id, revision) => request.post(`/bid-check/${id}/extract`, { revision })
export const saveCheckRules = (id, data) => request.put(`/bid-check/${id}/rules`, data)
export const runBidCheck = (id, data) => request.post(`/bid-check/${id}/run`, data, { timeout: 0 })
export const cancelBidCheck = id => request.post(`/bid-check/${id}/cancel`)
export const exportBidCheck = id => request.get(`/bid-check/${id}/report`, { responseType: 'blob' })
