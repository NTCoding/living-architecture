#!/usr/bin/env node
import { runFactoryPlan } from './program'

process.exitCode = await runFactoryPlan(process.env, process.argv.slice(2))
