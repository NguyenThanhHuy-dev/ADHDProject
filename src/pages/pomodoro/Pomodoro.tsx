import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Paper,
  Grid,
  IconButton,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stepper,
  Step,
  StepLabel,
  StepContent,
} from '@mui/material';
import {
  PlayArrow as PlayIcon,
  Pause as PauseIcon,
  Refresh as RefreshIcon,
  Settings as SettingsIcon,
  Restore as RestoreIcon,
  Help as HelpIcon,
} from '@mui/icons-material';
import { useCancelSession, useMe, useOverview, useStartSession, useTasks } from '../../api/hooks';
import useSoundStore from '../../store/soundStore';
import useTimerStore, {
  DEFAULT_BREAK_TIME,
  DEFAULT_WORK_TIME,
  timeLeft as secondsLeft,
} from '../../store/timerStore';

const POMODORO_DURATIONS = [15, 25, 45, 60, 90, 120];
const BREAK_DURATIONS = [5, 10, 15];
const GRAY_TASK_DURATION = 15;

// Updated color scheme progressing from cool to warm as duration increases
const DURATION_COLORS: Record<number, string> = {
  15: '#4cc9f0', // Cool blue for short sessions
  25: '#4361ee', // Medium blue for standard sessions
  45: '#3a0ca3', // Deep blue for extended sessions
  60: '#7209b7', // Purple for long sessions
  90: '#f72585', // Hot pink for very long sessions
  120: '#ff9e00', // Warm orange for ultra-long sessions
};

const QUADRANT_POINTS: Record<string, number> = {
  q1: 15, // Urgent & Important
  q2: 10, // Important, Not Urgent
  q3: 5, // Urgent, Not Important
  q4: 1, // Not Urgent, Not Important
};

function Pomodoro() {
  const timer = useTimerStore();
  const { isWorkMode, workTime, breakTime, total: totalTime, selectedTask } = timer;
  const isRunning = timer.endAt !== null;
  const [now, setNow] = useState(() => Date.now());
  const timeLeft = secondsLeft(timer, now);
  const backgroundColor = DURATION_COLORS[workTime];
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [activeStep, setActiveStep] = useState(0);

  const { data: user } = useMe();
  const { data: tasks = [] } = useTasks();
  const pendingTasks = tasks.filter((task) => !task.completed);
  // The task may have been finished or deleted since it was picked.
  const taskId = pendingTasks.some((task) => task.id === selectedTask) ? selectedTask : '';
  const needsTask = isWorkMode && !isRunning && !timer.sessionId && !taskId;
  const focus = useOverview().data?.focus;
  const startSession = useStartSession();
  const cancelSession = useCancelSession();
  const playSound = useSoundStore((state) => state.playSound);

  const tutorialSteps = [
    {
      label: 'Select a Task',
      description:
        'Choose a task from the dropdown menu. Gray tasks (not urgent, not important) will automatically set to 15 minutes, while other tasks will default to 25 minutes.',
    },
    {
      label: 'Adjust Timer (Optional)',
      description:
        'You can customize the work duration using the settings menu. Click the settings icon to open it. Different durations are recommended for different types of tasks.',
    },
    {
      label: 'Start the Timer',
      description:
        'Click the Start button to begin your work session. The circular progress indicator will show your remaining time.',
    },
    {
      label: 'Take Breaks',
      description:
        "After completing a work session, you'll automatically enter a break period. Use this time to rest and recharge.",
    },
    {
      label: 'Earn Points',
      description:
        'Complete tasks to earn points based on their importance and urgency. These points can be used to unlock rewards in the Rewards page.',
    },
  ];

  // Remaining time is derived from a wall-clock deadline so background-tab throttling cannot drift it.
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [isRunning]);

  const cancelOnServer = (id: string | null) => {
    if (id) cancelSession.mutate(id);
  };
  const cancelActiveSession = () => cancelOnServer(timer.reset());

  // While running (or on a break) a new length waits for the next session.
  const handleWorkTimeChange = (newDuration: number) => {
    useTimerStore.setState({ workTime: newDuration });
    if (!isRunning && isWorkMode) cancelActiveSession();
  };

  const handleTaskSelect = (id: string) => {
    useTimerStore.setState({ selectedTask: id });
    const task = tasks.find((t) => t.id === id);
    if (task && !isRunning) {
      handleWorkTimeChange(task.quadrant === 'q4' ? GRAY_TASK_DURATION : DEFAULT_WORK_TIME);
    }
  };

  // The promise (not a mutate callback) also settles after the user has moved to another page.
  const startOnServer = async () => {
    const { run } = useTimerStore.getState();
    const isCurrent = () => useTimerStore.getState().run === run;
    try {
      const { id } = await startSession.mutateAsync({
        taskId: taskId || null,
        plannedMinutes: workTime,
      });
      if (isCurrent()) useTimerStore.setState({ sessionId: id });
      else cancelOnServer(id);
    } catch (error) {
      if (!isCurrent()) return;
      timer.pause();
      useTimerStore.setState({ toast: { severity: 'error', message: (error as Error).message } });
    }
  };

  const handleStartPause = () => {
    if (needsTask) return;
    if (isRunning) {
      playSound('notification');
      timer.pause();
      return;
    }
    playSound('start');
    timer.begin(user?.id ?? null);
    if (isWorkMode && !timer.sessionId) void startOnServer();
  };

  const handleReset = () => {
    playSound('notification');
    cancelActiveSession();
  };

  const closeHelp = () => {
    setShowHelp(false);
    setActiveStep(0);
  };

  const handleSettingsSave = () => {
    cancelActiveSession();
    setShowSettings(false);
  };

  const handleResetToDefault = () => {
    useTimerStore.setState({ workTime: DEFAULT_WORK_TIME, breakTime: DEFAULT_BREAK_TIME });
    cancelActiveSession();
    playSound('notification');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getTaskPoints = (task: { quadrant: string }) => {
    return QUADRANT_POINTS[task.quadrant] || 0;
  };

  const handleNext = () => {
    setActiveStep((prevStep) => prevStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevStep) => prevStep - 1);
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4">Pomodoro Timer</Typography>
        <Box>
          <Tooltip title="Help">
            <IconButton onClick={() => setShowHelp(true)} sx={{ mr: 1 }}>
              <HelpIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Settings">
            <IconButton onClick={() => setShowSettings(!showSettings)}>
              <SettingsIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={7}>
          <Paper
            sx={{
              p: 3,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              transition: 'all 0.5s ease',
              background: `linear-gradient(135deg, ${backgroundColor}20 0%, ${backgroundColor}08 100%)`,
              boxShadow: `0 4px 20px ${backgroundColor}30`,
              '&:hover': {
                boxShadow: `0 6px 25px ${backgroundColor}40`,
              },
            }}
          >
            <Box
              sx={{
                position: 'relative',
                width: { xs: 240, sm: 300 },
                height: { xs: 240, sm: 300 },
              }}
            >
              <svg
                viewBox="0 0 100 100"
                style={{
                  width: '100%',
                  height: '100%',
                  transform: 'rotate(-90deg)',
                }}
              >
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  stroke="rgba(99,102,241,0.14)"
                  strokeWidth="4"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  stroke={backgroundColor}
                  strokeWidth="4"
                  strokeDasharray="283"
                  strokeDashoffset={(283 * timeLeft) / totalTime}
                  style={{
                    transition: 'stroke-dashoffset 1s linear, stroke 0.5s ease',
                    filter: 'drop-shadow(0 0 8px rgba(0,0,0,0.1))',
                  }}
                />
              </svg>
              <Box
                sx={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  textAlign: 'center',
                }}
              >
                <Typography
                  variant="h2"
                  component="div"
                  sx={{
                    color: backgroundColor,
                    textShadow: `0 2px 4px ${backgroundColor}30`,
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: { xs: '3rem', sm: '3.75rem' },
                  }}
                >
                  {formatTime(timeLeft)}
                </Typography>
                <Typography
                  variant="h6"
                  sx={{
                    color: 'text.secondary',
                    mt: 1,
                  }}
                >
                  {isWorkMode ? 'Work Session' : 'Break Time'}
                </Typography>
              </Box>
            </Box>

            {isWorkMode && (
              <FormControl sx={{ mt: 2, minWidth: 200 }}>
                <InputLabel>Select Task</InputLabel>
                <Select
                  value={taskId}
                  label="Select Task"
                  onChange={(e) => handleTaskSelect(e.target.value)}
                  disabled={isRunning}
                >
                  {pendingTasks.map((task) => (
                    <MenuItem key={task.id} value={task.id}>
                      <Tooltip
                        title={
                          task.quadrant === 'q4'
                            ? 'Gray tasks automatically set to 15 minutes'
                            : 'Other tasks automatically set to 25 minutes'
                        }
                        placement="right"
                      >
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            width: '100%',
                          }}
                        >
                          <Typography>{task.title}</Typography>
                          <Typography
                            sx={{
                              ml: 1,
                              color: 'text.secondary',
                              fontSize: '0.875rem',
                            }}
                          >
                            +{getTaskPoints(task)} pts
                          </Typography>
                        </Box>
                      </Tooltip>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            {needsTask && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                Pick a task to start the timer.
              </Typography>
            )}

            <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
              <Button
                variant="contained"
                color={isWorkMode ? 'primary' : 'secondary'}
                onClick={handleStartPause}
                startIcon={isRunning ? <PauseIcon /> : <PlayIcon />}
                disabled={needsTask}
              >
                {isRunning ? 'Pause' : 'Start'}
              </Button>
              <Button variant="outlined" onClick={handleReset} startIcon={<RefreshIcon />}>
                Reset
              </Button>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Statistics
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Sessions Completed
                </Typography>
                <Typography variant="h4">{focus?.totalSessions ?? 0}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Total Focus Time
                </Typography>
                <Typography variant="h4">{focus?.totalMinutes ?? 0}m</Typography>
              </Grid>
            </Grid>
          </Paper>

          {showSettings && (
            <Paper sx={{ p: 3, mt: 3 }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 2,
                }}
              >
                <Typography variant="h6">Timer Settings</Typography>
                <Tooltip title="Reset to default settings (25 min work, 5 min break)">
                  <Button
                    variant="outlined"
                    startIcon={<RestoreIcon />}
                    onClick={handleResetToDefault}
                    size="small"
                  >
                    Reset to Default
                  </Button>
                </Tooltip>
              </Box>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Work Duration</InputLabel>
                    <Select
                      value={workTime}
                      label="Work Duration"
                      onChange={(e) => handleWorkTimeChange(Number(e.target.value))}
                    >
                      {POMODORO_DURATIONS.map((duration) => (
                        <MenuItem key={duration} value={duration}>
                          <Tooltip
                            title={
                              duration === 25
                                ? 'Classic Pomodoro duration - recommended for most tasks'
                                : duration === 15
                                  ? "Short sessions - good for quick tasks or when you're feeling distracted"
                                  : duration === 45
                                    ? 'Extended sessions - good for deep work'
                                    : duration === 60
                                      ? 'Long sessions - ideal for complex tasks'
                                      : duration === 90
                                        ? 'Very long sessions - best for intense focus work'
                                        : 'Ultra-long sessions - use sparingly for marathon work sessions'
                            }
                            placement="right"
                          >
                            <Box sx={{ width: '100%' }}>
                              {duration} minutes
                              {selectedTask &&
                                tasks.find((t) => t.id === selectedTask)?.quadrant === 'q4' &&
                                duration === 15 && (
                                  <Typography
                                    component="span"
                                    sx={{
                                      ml: 1,
                                      color: 'text.secondary',
                                      fontSize: '0.75rem',
                                    }}
                                  >
                                    (Default for gray tasks)
                                  </Typography>
                                )}
                            </Box>
                          </Tooltip>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Break Duration</InputLabel>
                    <Select
                      value={breakTime}
                      label="Break Duration"
                      onChange={(e) =>
                        useTimerStore.setState({ breakTime: Number(e.target.value) })
                      }
                    >
                      {BREAK_DURATIONS.map((duration) => (
                        <MenuItem key={duration} value={duration}>
                          <Tooltip
                            title={
                              duration === 5
                                ? 'Standard break - recommended for most work sessions'
                                : duration === 10
                                  ? 'Extended break - good after longer work sessions'
                                  : 'Long break - ideal after intense focus periods'
                            }
                            placement="right"
                          >
                            <Box sx={{ width: '100%' }}>{duration} minutes</Box>
                          </Tooltip>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
              <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
                <Button variant="contained" onClick={handleSettingsSave}>
                  Save Settings
                </Button>
              </Box>
            </Paper>
          )}
        </Grid>
      </Grid>

      <Dialog open={showHelp} onClose={closeHelp} maxWidth="md" fullWidth>
        <DialogTitle>How to Use the Pomodoro Timer</DialogTitle>
        <DialogContent>
          <Stepper activeStep={activeStep} orientation="vertical">
            {tutorialSteps.map((step, index) => (
              <Step key={step.label}>
                <StepLabel>{step.label}</StepLabel>
                <StepContent>
                  <Typography>{step.description}</Typography>
                  <Box sx={{ mb: 2, mt: 2 }}>
                    <div>
                      <Button
                        variant="contained"
                        onClick={index === tutorialSteps.length - 1 ? closeHelp : handleNext}
                        sx={{ mt: 1, mr: 1 }}
                      >
                        {index === tutorialSteps.length - 1 ? 'Finish' : 'Continue'}
                      </Button>
                      <Button disabled={index === 0} onClick={handleBack} sx={{ mt: 1, mr: 1 }}>
                        Back
                      </Button>
                    </div>
                  </Box>
                </StepContent>
              </Step>
            ))}
          </Stepper>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 3, py: 2 }}>
          <Button onClick={closeHelp} color="inherit">
            Skip Tutorial
          </Button>
          <Button onClick={closeHelp} variant="contained">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default Pomodoro;
