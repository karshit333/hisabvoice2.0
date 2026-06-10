'use client';

import { useState, useRef, useEffect } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AudioRecorderProps {
    onRecordingComplete: (audioBlob: Blob) => void;
}

export default function AudioRecorder({ onRecordingComplete }: AudioRecorderProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false); // For future use when processing
    const [recordingDuration, setRecordingDuration] = useState(0);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<BlobPart[]>([]);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    chunksRef.current.push(e.data);
                }
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                onRecordingComplete(blob);
                // Stop all tracks to release microphone
                stream.getTracks().forEach((track) => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);

            // Start timer
            const startTime = Date.now();
            timerRef.current = setInterval(() => {
                setRecordingDuration(Math.floor((Date.now() - startTime) / 1000));
            }, 1000);

        } catch (err) {
            console.error('Error accessing microphone:', err);
            alert('Could not access microphone. Please ensure permissions are granted.');
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            setRecordingDuration(0);
            if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
            }
        }
    };

    useEffect(() => {
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, []);

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="flex flex-col items-center justify-center p-6 space-y-4 bg-white rounded-xl shadow-sm border border-slate-100">
            <div className={cn(
                "relative flex items-center justify-center w-24 h-24 rounded-full transition-all duration-300",
                isRecording ? "bg-red-50" : "bg-slate-50"
            )}>
                {/* Pulsing effect when recording */}
                {isRecording && (
                    <div className="absolute w-full h-full rounded-full bg-red-500/20 animate-ping" />
                )}

                <button
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isProcessing}
                    className={cn(
                        "relative z-10 flex items-center justify-center w-16 h-16 rounded-full transition-all duration-200 shadow-md",
                        isRecording
                            ? "bg-red-500 hover:bg-red-600 text-white"
                            : "bg-blue-600 hover:bg-blue-700 text-white"
                    )}
                >
                    {isProcessing ? (
                        <Loader2 className="w-8 h-8 animate-spin" />
                    ) : isRecording ? (
                        <Square className="w-6 h-6 fill-current" />
                    ) : (
                        <Mic className="w-8 h-8" />
                    )}
                </button>
            </div>

            <div className="flex flex-col items-center space-y-1">
                <h3 className="text-lg font-semibold text-slate-900">
                    {isRecording ? "Listening..." : "Tap to Speak"}
                </h3>
                <p className="text-sm text-slate-500 font-medium">
                    {isRecording ? formatTime(recordingDuration) : "Record your transaction"}
                </p>
            </div>

            {!isRecording && (
                <p className="text-xs text-slate-400 text-center max-w-[200px]">
                    Try saying: "Received 500 rupees from Ramesh for milk"
                </p>
            )}
        </div>
    );
}
