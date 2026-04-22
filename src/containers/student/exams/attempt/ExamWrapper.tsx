"use client";

import { SidebarProvider } from "@/components/ui/sidebar";
import React, { useEffect, useState } from "react";
import ExamContainer from "./ExamContainer";
import EligibilityTest from "./EligibilityTest";
import { useDispatch, useSelector } from "react-redux";
import {
  setAudioAccess,
  setFullScreen,
  setIsEligible,
  setOnlineStatus,
  setVideoAccess,
} from "@/lib/redux/state/ExamEligibilityTest";
import useAudioPermission from "@/hooks/browser_permissions/useAudioPermission";
import useVideoPermission from "@/hooks/browser_permissions/useVideoPermission";
import { useOnlineStatus } from "@/hooks/browser_permissions/useOnlineStatus";
import { useFullscreenStatus } from "@/hooks/browser_permissions/useFullscreenStatus";
import { RootState } from "@/lib/redux/store";
import useCameraCapture from "@/hooks/useCameraCapture";
import { useQuery } from "@tanstack/react-query";
import {
  exam_proctor_analysis_frame,
  get_attempt_violation,
} from "@/lib/server_api/student";
import { setAttempt, setViolations } from "@/lib/redux/state/ExamAttempt";
import { set } from "zod";
import { useSocket } from "@/hooks/useSocket";

function ExamWrapper({
  exam_id,
  exam_questions,
}: {
  exam_id: number;
  exam_questions: any;
}) {
  const audio_permission = useAudioPermission();
  const video_permission = useVideoPermission();
  const online_status = useOnlineStatus();
  const full_screen = useFullscreenStatus();
  const isEligible = useSelector(
    (state: RootState) => state.exam_eligibility_test.is_eligible,
  );

  const { socket, isConnected } = useSocket();

  const attempt_id = useSelector(
    (state: RootState) => state.exam_attempt.attempt?.id,
  );
  const dispatch = useDispatch();
  const [isProctored, setIsProctored] = useState<boolean>(true);

  const violationQuery = useQuery({
    queryKey: [
      "exams",
      parseInt(exam_id.toString()),
      "attempts",
      parseInt(attempt_id),
      "violations",
    ],
    queryFn: async () => {
      return await get_attempt_violation({ exam_id, attempt_id });
    },
  });

  useEffect(() => {
    const local_storage = JSON.parse(
      localStorage.getItem("user_answers") || "{}",
    );
    let data: object = {};
    for (const question of Object.values(exam_questions.questions)) {
      for (const q of Object.keys(question as object)) {
        if (local_storage.hasOwnProperty(q) === false) {
          data = {
            ...data,
            [q]: [],
          };
        } else {
          data = {
            ...data,
            [q]: local_storage[q],
          };
        }
      }
    }
    localStorage.setItem("user_answers", JSON.stringify(data));

    setIsProctored(exam_questions.attempt.exam.is_proctored);
  }, []);

  useEffect(() => {
    if (violationQuery.isSuccess) {
      dispatch(setViolations(violationQuery.data.data));
    }
  }, [violationQuery]);

  useEffect(() => {
    dispatch(setAttempt(exam_questions.attempt));
  }, [exam_questions]);

  useEffect(() => {
    console.log("Audio access changed: ", audio_permission);
    dispatch(setAudioAccess(audio_permission));
  }, [audio_permission]);

  useEffect(() => {
    console.log("video access changed: ", video_permission);
    dispatch(setVideoAccess(video_permission));
  }, [video_permission]);

  useEffect(() => {
    console.log("user network changed: ", online_status);
    dispatch(setOnlineStatus(online_status));
  }, [online_status]);

  useEffect(() => {
    console.log("full screen changed");
    dispatch(setFullScreen(full_screen));
  }, [full_screen]);

  if (isProctored && !isEligible) {
    return (
      <EligibilityTest setStartExam={() => dispatch(setIsEligible(true))} />
    );
  }

  if (!socket || !isConnected) {
    return (
      <section className="h-screen flex items-center justify-center">
        <p>
          Failed to connect the server. Please refresh the page and try again!
        </p>
      </section>
    );
  }

  return (
    <>
      <SidebarProvider>
        {attempt_id && (
          <ExamContainer
            isProctored={isProctored}
            exam_id={exam_id}
            exam_questions={exam_questions}
            socket={socket}
          />
        )}
      </SidebarProvider>
    </>
  );
}

export default ExamWrapper;
