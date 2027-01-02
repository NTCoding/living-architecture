# dev-workflow-v3 use cases

Commands and queries for the software factory workflow. Each command does one
thing to the outside world. The shell gives it the function of the external
client that does the work, such as a push with git or a comment on GitHub.

The external clients are the only code that touches `child_process`. They take
the function that runs a command, so the shell decides how a command is run.
