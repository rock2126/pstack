"""Run tests under a child subreaper in Linux containers without a reaping PID 1."""
import ctypes
import os
import sys

if sys.platform == 'linux' and ctypes.CDLL(None).prctl(36, 1, 0, 0, 0):
    raise OSError('PR_SET_CHILD_SUBREAPER failed')
pid = os.fork()
if not pid:
    os.execvp(sys.argv[1], sys.argv[1:])
while True:
    child, status = os.wait()
    if child == pid:
        sys.exit(os.waitstatus_to_exitcode(status))
