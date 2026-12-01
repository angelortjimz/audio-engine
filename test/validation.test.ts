import { describe, expect, it } from 'vitest'
import { describeAudioFileIssue } from '../src/validation'

describe('describeAudioFileIssue', () => {
  it('rejects empty files', () => {
    const issue = describeAudioFileIssue({ name: 'a.mp3', size: 0, type: 'audio/mpeg' })
    expect(issue?.kind).toBe('empty')
  })

  it('accepts audio MIME types', () => {
    expect(describeAudioFileIssue({ name: 'x', size: 10, type: 'audio/mpeg' })).toBeNull()
  })

  it('accepts known extensions without a MIME type', () => {
    expect(describeAudioFileIssue({ name: 'song.mp3', size: 10, type: '' })).toBeNull()
    expect(describeAudioFileIssue({ name: 'song.WAV', size: 10, type: '' })).toBeNull()
  })

  it('rejects unknown types', () => {
    const issue = describeAudioFileIssue({ name: 'data.bin', size: 10, type: '' })
    expect(issue?.kind).toBe('unsupported')
  })
})
