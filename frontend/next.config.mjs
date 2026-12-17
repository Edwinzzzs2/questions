import nextPWA from "@ducanh2912/next-pwa";

const withPWA = nextPWA({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
});

const PROXY_TARGET = (process.env.BACKEND_URL || "http://localhost:7011").replace(/\/$/, "");

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/mcp",
        destination: `${PROXY_TARGET}/mcp/`,
      },
      {
        source: "/api/:path*",
        destination: `${PROXY_TARGET}/:path*`,
      },
    ];
  },
};

export default withPWA(nextConfig);
