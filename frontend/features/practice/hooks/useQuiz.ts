"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { Question, submitAnswer, finishSession } from "../api";
import { saveProgress } from "@/features/wrong-book/api";
import { useUser } from "@/features/shared/contexts/UserContext";

interface AnswerState {
  userAnswer: string;
  isCorrect?: boolean;
  correctAnswer?: string;
  analysis?: string;
  submitted: boolean;
}

export function useQuiz(
  questions: Question[],
  sessionId: string,
  isWrongBook: boolean = false,
  initialIndex: number = 0
) {
  const { user } = useUser();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
  const [isFinishing, setIsFinishing] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [stats, setStats] = useState<{ correct: number; total: number } | null>(null);

  const currentQuestion = questions[currentIndex];
  
  // Auto-save progress for wrong book practice mode
  useEffect(() => {
    if (isWrongBook && user) {
      saveProgress(user.id, "wrong_book_practice", currentIndex).catch(console.error);
    }
  }, [currentIndex, isWrongBook, user]);

  const currentState = answers[currentQuestion?.id] || {
    userAnswer: "",
    submitted: false,
  };

  const isMultiple = currentQuestion?.type.includes("multiple");

  const toggleOption = useCallback(
    (optionLetter: string) => {
      if (currentState.submitted || !currentQuestion) return;

      setAnswers((prev) => {
        const id = currentQuestion.id;
        const state = prev[id] || { userAnswer: "", submitted: false };
        let newAnswer = state.userAnswer;

        if (isMultiple) {
          const currentSet = new Set(newAnswer.split("").filter(Boolean));
          if (currentSet.has(optionLetter)) {
            currentSet.delete(optionLetter);
          } else {
            currentSet.add(optionLetter);
          }
          newAnswer = Array.from(currentSet).sort().join("");
        } else {
          newAnswer = optionLetter;
        }

        return { ...prev, [id]: { ...state, userAnswer: newAnswer } };
      });
    },
    [currentQuestion, currentState.submitted, isMultiple]
  );

  const setShortAnswer = useCallback(
    (text: string) => {
      if (currentState.submitted || !currentQuestion) return;
      setAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          ...prev[currentQuestion.id],
          userAnswer: text,
        },
      }));
    },
    [currentQuestion, currentState.submitted]
  );

  const submitCurrent = useCallback(async () => {
    if (!user || !currentQuestion || currentState.submitted) return;
    if (!currentState.userAnswer) {
      alert("请先选择或输入答案");
      return;
    }

    try {
      const res = await submitAnswer(
        user.id,
        sessionId,
        currentQuestion.id,
        currentState.userAnswer
      );
      setAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          ...prev[currentQuestion.id],
          submitted: true,
          isCorrect: res.is_correct,
          correctAnswer: res.correct_answer,
          analysis: res.analysis,
        },
      }));
    } catch (err: any) {
      alert(err.message || "提交验证失败");
    }
  }, [user, currentQuestion, currentState, sessionId]);

  const goNext = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((p) => p + 1);
    }
  }, [currentIndex, questions.length]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((p) => p - 1);
    }
  }, [currentIndex]);

  const finish = useCallback(async () => {
    if (isFinishing || sessionFinished) return;
    setIsFinishing(true);
    try {
      const res = await finishSession(sessionId);
      setSessionFinished(true);
      setStats({ correct: res.correct_count, total: res.total_questions });
    } catch (err: any) {
      alert(err.message || "结束练习失败");
    } finally {
      setIsFinishing(false);
    }
  }, [sessionId, isFinishing, sessionFinished]);

  const summary = useMemo(() => {
    const total = questions.length;
    let correct = 0;
    let wrong = 0;
    let answered = 0;
    Object.values(answers).forEach((a) => {
      if (a.submitted) {
        answered++;
        if (a.isCorrect) correct++;
        else wrong++;
      }
    });
    return { total, correct, wrong, answered };
  }, [answers, questions.length]);

  return {
    currentIndex,
    currentQuestion,
    currentState,
    answers,
    isMultiple,
    toggleOption,
    setShortAnswer,
    submitCurrent,
    goNext,
    goPrev,
    finish,
    isFinishing,
    sessionFinished,
    stats,
    summary,
  };
}
