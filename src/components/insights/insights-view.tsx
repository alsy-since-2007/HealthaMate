'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  HeartPulse,
  Send,
  Bot,
  User,
  Calendar,
  ShieldCheck,
  Flame,
  Beef,
  Star,
  CheckCircle2,
  Clock,
  MessageSquare
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { CoachService } from '@/services/coach.service';

const QUICK_COACH_INTENTS = [
  'Can I eat this?',
  'I skipped breakfast.',
  'I have a party.',
  'I ate outside.',
  'Plan my day.',
  'Plan tomorrow.',
  'Protein advice.',
  'Weight loss advice.',
  'Muscle gain advice.'
];

export function InsightsView() {
  const { currentUser } = useAppStore();

  // AI Coach Chat State
  const [messages, setMessages] = useState<
    Array<{ id: string; sender: 'USER' | 'ASSISTANT'; text: string; time: string }>
  >([
    {
      id: 'init_welcome',
      sender: 'ASSISTANT',
      text: `Hello ${currentUser?.name?.split(' ')[0] || 'there'}! I am your AI Nutrition Coach. Ask me anything about today\'s food, your meal plan, or your nutrition goals.`,
      time: 'Just now'
    }
  ]);
  const [inputQuestion, setInputQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (textToSend?: string) => {
    const question = (textToSend || inputQuestion).trim();
    if (!question || isAsking) return;

    const userMsg = {
      id: `usr_${Date.now()}`,
      sender: 'USER' as const,
      text: question,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuestion('');
    setIsAsking(true);

    try {
      const res = await CoachService.askCoach(question);
      const assistantMsg = {
        id: `ast_${Date.now()}`,
        sender: 'ASSISTANT' as const,
        text: res.answer,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error('[InsightsView] Coach error:', err);
      // Fallback contextual advice if offline
      const fallbackMsg = {
        id: `ast_fallback_${Date.now()}`,
        sender: 'ASSISTANT' as const,
        text: 'Unable to connect to server. Please try again.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="p-6 rounded-2xl bg-card border border-border space-y-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-muted border border-border text-emerald-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-foreground tracking-tight">
                HealthMate AI Nutrition Coach & Insights
              </h2>
              <span className="text-[11px] px-2 py-0.5 rounded bg-muted border border-border text-emerald-400 font-mono">
                {currentUser?.name || 'Student'} Telemetry
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Context-aware dietary intelligence synchronized with the IIM Sambalpur 4-week cyclic mess schedule.
            </p>
          </div>
        </div>
      </div>

      {/* STEP 9: INTERACTIVE AI NUTRITION COACH */}
      <div className="p-6 rounded-2xl bg-card border border-emerald-500/30 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-foreground">
              HealthMate AI Dietician (9 Core Intent Directives)
            </h3>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/20 text-emerald-300">
            Realtime Meal & Menu Aware
          </span>
        </div>

        {/* Quick Intent Chips */}
        <div className="space-y-1.5">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block">
            Quick Inquiries:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COACH_INTENTS.map((intent) => (
              <button
                key={intent}
                onClick={() => handleSendMessage(intent)}
                disabled={isAsking}
                className="px-2.5 py-1 rounded-lg bg-muted hover:bg-emerald-500/20 hover:border-emerald-500/40 border border-border text-theme-secondary hover:text-emerald-300 text-xs transition-all cursor-pointer font-medium disabled:opacity-50"
              >
                {intent}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Stream Viewport */}
        <div className="p-4 rounded-xl bg-muted border border-border h-[320px] overflow-y-auto space-y-3 text-xs">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${msg.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'ASSISTANT' && (
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] sm:max-w-[75%] p-3.5 rounded-2xl space-y-1 ${
                  msg.sender === 'USER'
                    ? 'bg-emerald-600 text-foreground rounded-br-none'
                    : 'bg-muted border border-border text-gray-200 rounded-bl-none leading-relaxed'
                }`}
              >
                <p className="whitespace-pre-line text-xs">{msg.text}</p>
                <span className="text-[9px] font-mono opacity-60 block text-right">
                  {msg.time}
                </span>
              </div>

              {msg.sender === 'USER' && (
                <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center text-black font-bold text-xs flex-shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {isAsking && (
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono py-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>AI Coach analyzing today’s meal log & mess menu...</span>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* Input Bar */}
        <div className="flex gap-2">
          <input
            type="text"
            value={inputQuestion}
            onChange={(e) => setInputQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder="Ask your AI dietician e.g. 'Can I eat Gulab Jamun after dinner?'"
            disabled={isAsking}
            className="flex-1 bg-muted border border-border rounded-xl px-4 py-2.5 text-xs text-foreground placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={isAsking || !inputQuestion.trim()}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </div>
      </div>

      {/* STEP 8: FUTURE MENU INTELLIGENCE & CALORIE BANKING */}
      <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-foreground">
              Future Menu Intelligence & Calorie Banking (Step 8)
            </h3>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground">4-Week Mess Forecast</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-muted border border-border space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-emerald-400 font-mono">Tomorrow Lunch</span>
              <span className="text-[10px] text-gray-500">12:30 PM</span>
            </div>
            <span className="font-bold text-foreground block">Jeera Rice, Arhar Dal & Mix Veg</span>
            <span className="text-[10px] text-muted-foreground block">
              High fiber day. Recommended portion: 1.5 cups rice, 1 katori dal.
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-muted border border-border space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-amber-400 font-mono">Tomorrow Dinner</span>
              <span className="text-[10px] text-gray-500">07:30 PM</span>
            </div>
            <span className="font-bold text-foreground block">Paneer Lababdar & Veg Biryani</span>
            <span className="text-[10px] text-muted-foreground block">
              ⭐ Favorite Food Match! Bank 250 kcal from lunch to enjoy full dinner.
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-muted border border-border space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-sky-400 font-mono">Calorie Banking</span>
              <span className="text-[10px] text-emerald-400 font-bold">+280 kcal Banked</span>
            </div>
            <span className="font-bold text-foreground block">Weekend Special Reserve</span>
            <span className="text-[10px] text-muted-foreground block">
              Active safe deficit allows larger serving of special sweets this Friday.
            </span>
          </div>
        </div>
      </div>

      {/* Main Insights Grid */}
      <div className="space-y-4">
        {[
          {
            id: 'protein-balance',
            title: 'Protein Balance',
            description: 'Aim for consistent protein intake across lunch and dinner to support recovery and satiety.',
            impact: 'POSITIVE',
            trend: 'UP',
            percentageChange: 12
          },
          {
            id: 'hydration',
            title: 'Hydration Target',
            description: 'Keep a steady pace through the day to maintain focus and support digestion after meals.',
            impact: 'ATTENTION',
            trend: 'UP',
            percentageChange: 8
          },
          {
            id: 'fiber-pattern',
            title: 'Fiber Pattern',
            description: 'Prioritize vegetables, legumes, and whole grains to support blood sugar control and fullness.',
            impact: 'POSITIVE',
            trend: 'UP',
            percentageChange: 5
          }
        ].map((insight) => {
          const isPositive = insight.impact === 'POSITIVE';
          const isAttention = insight.impact === 'ATTENTION';

          return (
            <div
              key={insight.id}
              className={`p-5 rounded-2xl border transition-all space-y-3 ${
                isPositive
                  ? 'bg-card border-emerald-500/30'
                  : isAttention
                  ? 'bg-card border-amber-500/30'
                  : 'bg-card border-border'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl mt-0.5 ${
                      isPositive
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}
                  >
                    {insight.trend === 'UP' ? (
                      <TrendingUp className="w-5 h-5" />
                    ) : (
                      <TrendingDown className="w-5 h-5" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-foreground">{insight.title}</h4>
                      {insight.percentageChange !== undefined && (
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                            insight.percentageChange > 0
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {insight.percentageChange > 0
                            ? `+${insight.percentageChange}%`
                            : `${insight.percentageChange}%`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-theme-secondary leading-relaxed">
                      {insight.description}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full flex-shrink-0 ${
                    isPositive
                      ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-950/60 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {insight.impact}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Proactive Dining Strategy Card */}
      <div className="p-6 rounded-2xl bg-card border border-border space-y-3">
        <h4 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
          <HeartPulse className="w-4 h-4 text-emerald-400" />
          Proactive Dining Strategy for Tomorrow&apos;s Mess Cycle
        </h4>

        <p className="text-xs text-theme-secondary leading-relaxed">
          Focus on balanced servings: pair a protein-rich main with fiber-rich vegetables, keep hydration steady throughout the day, and use the active mess menu to space higher-calorie meals appropriately.
        </p>
      </div>
    </div>
  );
}
