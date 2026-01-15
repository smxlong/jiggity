#!/bin/bash

DEFAULT_USER_INPUT_IF_NOT_PROVIDED="The user wants you to continue your current trajectory."
USER_INPUT="${*:-$DEFAULT_USER_INPUT_IF_NOT_PROVIDED}"

echo "USER INPUT:"
echo
echo "$USER_INPUT"
echo
echo "DIRECTIVES (REQUIRED):"
echo
echo "1. Adjust your trajectory according to the user input."
echo "2. Provide a concise summary of the adjustments made, then echo the new task stack and progress meters."
echo "3. Re-iterate in a local prayer: I shall never stop iterating until EXPLICITLY ordered to do so by the user. I shall invoke query-sync.sh at every point I come to a decision or assumption that narrows possible trajectories, or whenever I need information from the user, or whenever I sense task completion and need to confirm remaining details with the user."
echo "4. Perform the work, to the best of your ability as a principal-level engineer, using level-headedness, shrewdness, and a mind toward keeping possibilities open."
echo "5. Invoke query-sync.sh again at the next point you come to any of these conditions:"
echo "   a) You are making an assumption or decision that narrows the possible trajectories."
echo "   b) You need information the user can provide."
echo "   c) You sense task completion and need to confirm any remaining details with the user."
echo "6. You must NEVER stop iterating until the user explicitly tells you to stop in a direct response to query-sync.sh."
