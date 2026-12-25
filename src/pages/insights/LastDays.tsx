import {
  Box,
  Grid,
  List,
  ListItem,
  ListItemText,
  Paper,
  Typography,
  useTheme,
} from '@mui/material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useHeatmap, useSessions, useTasks } from '../../api/hooks';
import useThemeStore from '../../store/themeStore';

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** The last week, day by day. Grid items: goes inside a Grid container. */
const LastDays = () => {
  const theme = useTheme();
  const animate = !useThemeStore((state) => state.reducedMotion);
  const { data: tasks = [] } = useTasks();
  const { data: sessions = [] } = useSessions();
  const lastDays = useHeatmap(1).data?.days ?? [];
  // The API returns the newest sessions first.
  const recentSessions = sessions.slice(0, 5);

  // The server sends one entry per day, empty days included, so a day off shows as zero.
  const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-CA');
  const taskChartData = lastDays.map(({ date }) => ({
    date,
    count: tasks.filter((t) => t.completed && dayKey(t.completedAt ?? t.createdAt) === date).length,
  }));
  const totalFocusHours = (lastDays.reduce((sum, d) => sum + d.minutes, 0) / 60).toFixed(1);

  const chartAxis = { fontSize: 12, fill: theme.palette.text.secondary };
  const chartTooltip = {
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 10,
    color: theme.palette.text.primary,
  };

  return (
    <>
      <Grid item xs={12} md={7}>
        <Paper sx={{ p: 3, height: '100%' }}>
          <Typography variant="h6" gutterBottom>
            Focus in the last 7 days: {totalFocusHours}h
          </Typography>
          <Box sx={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lastDays} margin={{ top: 8, right: 8, left: -12 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme.palette.divider}
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tick={chartAxis}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${v}m`}
                  tick={chartAxis}
                  tickLine={false}
                  axisLine={false}
                />
                <RechartsTooltip
                  formatter={(value) => [`${value} min`, 'Focus time']}
                  contentStyle={chartTooltip}
                />
                <Line
                  isAnimationActive={animate}
                  type="monotone"
                  dataKey="minutes"
                  stroke={theme.palette.primary.main}
                  strokeWidth={3}
                  dot={{ r: 4, fill: theme.palette.primary.main, strokeWidth: 0 }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      </Grid>

      <Grid item xs={12} md={5}>
        <Paper sx={{ p: 3, height: '100%' }}>
          <Typography variant="h6" gutterBottom>
            Tasks finished in the last 7 days
          </Typography>
          <Box sx={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={taskChartData} margin={{ top: 8, right: 8, left: -24 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme.palette.divider}
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tick={chartAxis}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis allowDecimals={false} tick={chartAxis} tickLine={false} axisLine={false} />
                <RechartsTooltip
                  cursor={{ fill: theme.palette.action.hover }}
                  formatter={(value) => [`${value} tasks`, 'Completed']}
                  contentStyle={chartTooltip}
                />
                <Bar
                  isAnimationActive={animate}
                  dataKey="count"
                  fill={theme.palette.secondary.main}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      </Grid>

      <Grid item xs={12}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Recent sessions
          </Typography>
          {recentSessions.length === 0 ? (
            <Typography color="text.secondary">
              No sessions yet. Start one on Today to see your history here.
            </Typography>
          ) : (
            <List disablePadding>
              {recentSessions.map((session) => (
                <ListItem key={session.id} divider sx={{ px: 0 }}>
                  <ListItemText
                    primary={
                      session.startTime
                        ? new Date(session.startTime).toLocaleDateString()
                        : 'Unknown date'
                    }
                    secondary={`${session.duration} min`}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </Paper>
      </Grid>
    </>
  );
};

export default LastDays;
