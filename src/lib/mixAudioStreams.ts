export class AudioStreamMixer {
  private context: AudioContext | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;
  private sources: MediaStreamAudioSourceNode[] = [];

  mix(streams: MediaStream[]): MediaStream {
    this.disconnectSources();

    if (!this.context || !this.destination) {
      this.context = new AudioContext();
      this.destination = this.context.createMediaStreamDestination();
    }

    const destination = this.destination;

    for (const stream of streams) {
      if (stream.getAudioTracks().length === 0) continue;
      const source = this.context.createMediaStreamSource(stream);
      source.connect(destination);
      this.sources.push(source);
    }

    return destination.stream;
  }

  close() {
    this.disconnectSources();
    void this.context?.close();
    this.context = null;
    this.destination = null;
  }

  private disconnectSources() {
    for (const source of this.sources) {
      source.disconnect();
    }
    this.sources = [];
  }
}
