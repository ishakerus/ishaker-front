import { Box, Text, VisuallyHidden } from "@chakra-ui/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usd } from "../../lib/portal/machineAccess";

export default function RevenueChart({ rows }: { rows: Array<{ label: string; dollars: number }> }) {
  return <>
    <Box h="240px" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.1)" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "rgba(255,255,255,0.2)" }} tick={{ fill: "#bab3ae", fontSize: 12 }} />
          <YAxis width={56} tickLine={false} axisLine={false} tick={{ fill: "#bab3ae", fontSize: 12 }} tickFormatter={(value: number) => usd(value * 100)} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.06)" }} content={({ active, payload }) => active && payload?.length
            ? <Box bg="bg.800" border="1px solid" borderColor="whiteAlpha.300" borderRadius="md" px="3" py="2"><Text fontWeight="700">{usd(Number(payload[0].value) * 100)}</Text><Text fontSize="sm" color="bg.300">{payload[0].payload.label}</Text></Box> : null} />
          <Bar dataKey="dollars" fill="#38A169" maxBarSize={48} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </Box>
    <VisuallyHidden><table><caption>Revenue by month</caption><tbody>{rows.map((row) => <tr key={row.label}><th scope="row">{row.label}</th><td>{usd(row.dollars * 100)}</td></tr>)}</tbody></table></VisuallyHidden>
  </>;
}
