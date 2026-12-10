import React from "react";
import { ArrowRight, Quote } from "lucide-react";
import { ButtonLink, GlassCard } from "@/components/ui";
import { CALL_TO_ACTION, TESTIMONIALS } from "./home-content";

/** Campus impact stories marked up as quotations with attributed captions. */
export function TestimonialsSection(): React.ReactElement {
  return (
    <section aria-labelledby="testimonials-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 id="testimonials-heading" className="text-2xl sm:text-3xl font-bold">
            Campus Impact Stories
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Real workflows powering Northbridge University &amp; campus security desks.
          </p>
        </div>
        <ButtonLink variant="secondary" href="/auth/login">
          {CALL_TO_ACTION.testimonialsLinkLabel}{" "}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </ButtonLink>
      </div>

      <ul className="grid md:grid-cols-3 gap-5">
        {TESTIMONIALS.map((testimonial) => (
          <li key={testimonial.author}>
            <GlassCard className="h-full">
              <figure className="h-full flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <Quote aria-hidden="true" className="h-5 w-5 text-pink-600 dark:text-pink-400" />
                  <blockquote className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    <p>&ldquo;{testimonial.quote}&rdquo;</p>
                  </blockquote>
                </div>
                <figcaption className="border-t border-slate-200 dark:border-white/10 pt-3">
                  <p className="text-sm font-bold">{testimonial.author}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{testimonial.role}</p>
                </figcaption>
              </figure>
            </GlassCard>
          </li>
        ))}
      </ul>
    </section>
  );
}
