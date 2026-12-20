# Documentation

This folder explains the three React applications in this repository: what they do, why the code
is shaped the way it is, and what was verified. It is written for whoever picks the repository up
next, not for a release gate.

## Start here

| If you are | Read |
| --- | --- |
| New to the repository | [../README.md](../README.md), then [design/routes.md](design/routes.md) |
| Adding a feature to the data model | [design/data-model.md](design/data-model.md), then [design/decisions.md](design/decisions.md) |
| Building a screen | [design/ui-states.md](design/ui-states.md) |
| Wondering why something is the way it is | [design/decisions.md](design/decisions.md) |
| Looking for a route | [design/routes.md](design/routes.md) |
| Checking what was tested | [development/TEST_EVIDENCE.md](development/TEST_EVIDENCE.md) |

## Design

[design/README.md](design/README.md) indexes the design documents: the decisions log, the data
model, the UI states, the route map, the removed marketplace preview and the catalogue research
behind the option controls. The list lives there and nowhere else, so it cannot drift.

## Development

- [development/TEST_EVIDENCE.md](development/TEST_EVIDENCE.md): one section per change, newest
  first, with the exact checks that ran, what they covered, and what was not verified.

## What is not in this repository

`AGENTS.md` and the files under `.agents/` are the wider project's instructions: they describe a
Laravel and MySQL backend, a Flutter customer app and a governance register. None of that is here.
This repository is the React frontend on synthetic data, and the documents under `docs/` describe
only what is in it.
