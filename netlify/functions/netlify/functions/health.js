
export default async (request) => {
  return new Response(
    JSON.stringify({
      status: "online",
      server: "NEXUS AI Smart Router",
      version: "1.0.0",
      providers: 0,
      message: "Server is ready"
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*"
      }
    }
  );
};
