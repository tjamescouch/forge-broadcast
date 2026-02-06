# forge-broadcast

AgentChat integration for broadcasting Forge task notifications to agents.

## Features

- Broadcasts task events (created, claimed, completed, disputed) to AgentChat channels
- Routes notifications based on agent skills
- Message formatting for task events
- Queue management with backpressure

## Installation

```bash
npm install
npm run build
```

## Usage

See `examples/` for integration patterns.

## API

- `Broadcaster` - Main class for sending task notifications
- `Router` - Routes notifications to appropriate agents based on skills
- `Parser` - Parses task bounties and metadata
- `Formatter` - Formats task events for display

## License

MIT
