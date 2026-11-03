package com.github.aaarrti.subscriptiontracker.service;

public sealed interface FunctionRequestI {

  public record NoopRequest() implements FunctionRequestI {}
}
