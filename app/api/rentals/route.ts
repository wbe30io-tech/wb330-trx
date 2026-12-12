// No supplier or settlement service is connected. Reject requests from older clients.
export function GET() {
  return Response.json({ error: "Rental orders are currently unavailable." }, {
    status: 503, headers: { "Cache-Control": "no-store" },
  });
}
export const POST = GET;
