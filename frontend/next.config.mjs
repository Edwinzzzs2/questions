import nextPWA from "@ducanh2912/next-pwa";

const withPWA = nextPWA({
  dest: "public",
  disable: false,
});

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:7011";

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

