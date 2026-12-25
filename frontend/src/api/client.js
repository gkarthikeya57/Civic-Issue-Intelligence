import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cii_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const HYDERABAD_LOCALITIES = [
  { name: 'Madhapur', lat: 17.4483, lng: 78.3915 },
  { name: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
  { name: 'Kondapur', lat: 17.4622, lng: 78.3568 },
  { name: 'Banjara Hills', lat: 17.4156, lng: 78.4347 },
  { name: 'Jubilee Hills', lat: 17.4326, lng: 78.4071 },
  { name: 'Kukatpally', lat: 17.4948, lng: 78.3996 },
  { name: 'Ameerpet', lat: 17.4375, lng: 78.4482 },
  { name: 'Begumpet', lat: 17.4447, lng: 78.4664 },
  { name: 'Secunderabad', lat: 17.4399, lng: 78.4983 },
  { name: 'Miyapur', lat: 17.4968, lng: 78.3614 },
  { name: 'LB Nagar', lat: 17.3457, lng: 78.5522 },
  { name: 'Dilsukhnagar', lat: 17.3688, lng: 78.5247 },
  { name: 'Uppal', lat: 17.4058, lng: 78.5591 },
  { name: 'Himayatnagar', lat: 17.4018, lng: 78.4847 },
  { name: 'Tolichowki', lat: 17.3976, lng: 78.4148 },
  { name: 'Somajiguda', lat: 17.4239, lng: 78.4586 },
]
