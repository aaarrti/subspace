package com.github.aaarrti.subscriptiontracker;

import com.github.aaarrti.subscriptiontracker.service.FunctionRequestI;
import com.github.aaarrti.subscriptiontracker.service.FunctionResponseI;
import com.github.aaarrti.subscriptiontracker.service.SubscriptionTrackerRequestHandler;
import java.util.function.Function;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class SubcriptionTrackerApplication {

  public static void main(String[] args) {
    SpringApplication.run(SubcriptionTrackerApplication.class, args);
  }

  @Bean
  public Function<FunctionRequestI, FunctionResponseI> cloudRunFunction(
      SubscriptionTrackerRequestHandler handler) {
    return request -> handler.handle(request);
  }
}
