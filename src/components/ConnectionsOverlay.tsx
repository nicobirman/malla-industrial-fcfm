import React, { useEffect, useState } from 'react';
import type { Course } from '../types/curriculum';
import type { CourseGraphIndex } from '../utils/graph';

interface Point {
  left: number;
  right: number;
  centerY: number;
}

interface EdgePath {
  key: string;
  d: string;
  type: 'prereq_ok' | 'prereq_missing' | 'unlock' | 'ambient';
}

interface ConnectionsOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  cardRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
  courses: Course[];
  graph: CourseGraphIndex;
  activeCourseId: string | null;
  approvedSet: Set<string>;
  showAllConnections: boolean;
  layoutVersion: number;
}

export const ConnectionsOverlay: React.FC<ConnectionsOverlayProps> = ({
  containerRef,
  cardRefs,
  courses,
  graph,
  activeCourseId,
  approvedSet,
  showAllConnections,
  layoutVersion,
}) => {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [edges, setEdges] = useState<EdgePath[]>([]);

  useEffect(() => {
    const compute = () => {
      const container = containerRef.current;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const scrollLeft = container.scrollLeft;
      const scrollTop = container.scrollTop;

      setSize({
        width: container.scrollWidth,
        height: container.scrollHeight,
      });

      const positions = new Map<string, Point>();
      for (const [id, el] of cardRefs.current.entries()) {
        const rect = el.getBoundingClientRect();
        positions.set(id, {
          left: rect.left - containerRect.left + scrollLeft,
          right: rect.right - containerRect.left + scrollLeft,
          centerY: rect.top - containerRect.top + scrollTop + rect.height / 2,
        });
      }

      const buildCurve = (fromId: string, toId: string): string | null => {
        const from = positions.get(fromId);
        const to = positions.get(toId);
        if (!from || !to) return null;

        const startX = from.right;
        const startY = from.centerY;
        const endX = to.left;
        const endY = to.centerY;
        const dx = Math.max(36, Math.abs(endX - startX) * 0.45);

        return `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;
      };

      const nextEdges: EdgePath[] = [];

      if (showAllConnections) {
        for (const c of courses) {
          for (const prereqId of c.prerequisites) {
            const d = buildCurve(prereqId, c.id);
            if (d) {
              nextEdges.push({
                key: `ambient-${prereqId}-${c.id}`,
                d,
                type: 'ambient',
              });
            }
          }
        }
      }

      if (activeCourseId) {
        const activeCourse = graph.byId.get(activeCourseId);
        if (activeCourse) {
          for (const prereqId of activeCourse.prerequisites) {
            const d = buildCurve(prereqId, activeCourse.id);
            if (d) {
              nextEdges.push({
                key: `in-${prereqId}-${activeCourse.id}`,
                d,
                type: approvedSet.has(prereqId) ? 'prereq_ok' : 'prereq_missing',
              });
            }
          }

          const dependents = graph.directDependents.get(activeCourse.id) ?? [];
          for (const depId of dependents) {
            const d = buildCurve(activeCourse.id, depId);
            if (d) {
              nextEdges.push({
                key: `out-${activeCourse.id}-${depId}`,
                d,
                type: 'unlock',
              });
            }
          }
        }
      }

      setEdges(nextEdges);
    };

    const rafId = requestAnimationFrame(compute);
    const container = containerRef.current;
    const observer = container ? new ResizeObserver(compute) : null;
    if (container && observer) {
      observer.observe(container);
    }
    window.addEventListener('resize', compute);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [containerRef, cardRefs, courses, graph, activeCourseId, approvedSet, showAllConnections, layoutVersion]);

  if (edges.length === 0) return null;

  return (
    <svg
      className="pointer-events-none absolute top-0 left-0 z-10 overflow-visible"
      width={size.width}
      height={size.height}
    >
      <defs>
        <marker
          id="arrow-prereq-ok"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#1F7A4D" />
        </marker>
        <marker
          id="arrow-prereq-missing"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#C0811A" />
        </marker>
        <marker
          id="arrow-unlock"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#1B4D89" />
        </marker>
      </defs>

      {edges.map((edge) => {
        if (edge.type === 'ambient') {
          return (
            <path
              key={edge.key}
              d={edge.d}
              fill="none"
              stroke="currentColor"
              className="text-[#5C6778]/25 dark:text-[#8A94A6]/20"
              strokeWidth={1.2}
            />
          );
        }

        const stroke =
          edge.type === 'prereq_ok'
            ? '#1F7A4D'
            : edge.type === 'prereq_missing'
            ? '#C0811A'
            : '#1B4D89';

        const markerEnd =
          edge.type === 'prereq_ok'
            ? 'url(#arrow-prereq-ok)'
            : edge.type === 'prereq_missing'
            ? 'url(#arrow-prereq-missing)'
            : 'url(#arrow-unlock)';

        return (
          <path
            key={edge.key}
            d={edge.d}
            fill="none"
            stroke={stroke}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeDasharray={edge.type === 'prereq_missing' ? '5 4' : undefined}
            markerEnd={markerEnd}
          />
        );
      })}
    </svg>
  );
};
