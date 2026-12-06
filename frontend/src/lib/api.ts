import axios from "axios";
import { getSession } from "next-auth/react";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000",
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor: attach JWT token from NextAuth session
api.interceptors.request.use(
  async (config) => {
    if (typeof window !== "undefined") {
      const session = await getSession();
      if (session?.accessToken) {
        config.headers.Authorization = `Bearer ${session.accessToken}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle common errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== "undefined") {
        // Don't redirect to login on public pages (tournaments, match viewing)
        const path = window.location.pathname;
        const isPublicPage =
          /^\/tournaments(\/[^/]+)?$/.test(path) ||
          /^\/tournaments\/[^/]+\/analytics/.test(path) ||
          /^\/matches\/[^/]+\/(live|dashboard|analytics)/.test(path) ||
          /^\/matches\/[^/]+$/.test(path) ||
          path === "/";

        if (!isPublicPage) {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
