import React, { Component } from 'react'
export class WatchBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    this.props.collector.capture(error, {
      source: this.props.source ?? 'react',
      component: this.props.component,
      type: 'ReactRenderError',
      severity: 'critical',
    })
  }
  render() {
    return this.state.failed
      ? (this.props.fallback ?? <p role="alert">This view could not load.</p>)
      : this.props.children
  }
}
