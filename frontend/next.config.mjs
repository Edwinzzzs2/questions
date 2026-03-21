import nextPWA from "@ducanh2912/next-pwa";

const withPWA = nextPWA({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
});

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8011";

const nextConfig = {


  // allowedDevOrigins: ["192.168.31.26"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/:path*`,
      },
    ];
  },
};

export default withPWA(nextConfig);

